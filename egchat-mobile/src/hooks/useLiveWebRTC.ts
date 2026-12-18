/**
 * useLiveWebRTC — Streaming P2P para directos en EGCHAT
 *
 * Anfitrión: NO abre una segunda cámara — usa el stream de LiveCamera/expo-camera
 *            que ya está capturado. Solo distribuye vía WebRTC a cada espectador.
 * Espectador: recibe el stream del anfitrión y lo muestra con RTCView.
 *
 * Señalización por Supabase Realtime (mismo canal `live:<liveId>` que ya usan
 * comentarios y reacciones).
 */
import { useEffect, useRef, useState, useCallback } from 'react';
import { Platform } from 'react-native';
import { supabase } from '../supabase';

let NativeRTC: any = null;
try {
  if (Platform.OS !== 'web') NativeRTC = require('react-native-webrtc');
} catch { NativeRTC = null; }

export const HAS_WEBRTC = !!NativeRTC;
const STUN = { iceServers: [{ urls: 'stun:stun.l.google.com:19302' }] };

// ─────────────────────────────────────────────────────────────────
// ANFITRIÓN
// No captura cámara — usa el stream externo ya capturado por LiveCamera
// ─────────────────────────────────────────────────────────────────
export function useHostLiveWebRTC(
  liveId: string | null,
  active: boolean,
  externalStream?: any,
) {
  const channelRef = useRef<any>(null);
  const peersRef   = useRef<Map<string, any>>(new Map());
  const [viewerCount, setViewerCount] = useState(0);

  const createPeerForViewer = useCallback(async (viewerId: string) => {
    if (!NativeRTC || !liveId) return;
    if (peersRef.current.has(viewerId)) return;

    const pc = new NativeRTC.RTCPeerConnection(STUN);
    peersRef.current.set(viewerId, pc);
    setViewerCount(peersRef.current.size);

    if (externalStream) {
      try {
        externalStream.getTracks?.().forEach((track: any) => {
          pc.addTrack(track, externalStream);
        });
      } catch {}
    }

    pc.onicecandidate = (e: any) => {
      if (!e.candidate || !channelRef.current) return;
      channelRef.current.send({
        type: 'broadcast', event: 'live_ice_host',
        payload: { to: viewerId, candidate: e.candidate },
      }).catch(() => {});
    };

    pc.onconnectionstatechange = () => {
      if (['disconnected', 'failed', 'closed'].includes(pc.connectionState)) {
        try { pc.close(); } catch {}
        peersRef.current.delete(viewerId);
        setViewerCount(peersRef.current.size);
      }
    };

    try {
      const offer = await pc.createOffer({});
      await pc.setLocalDescription(offer);
      channelRef.current?.send({
        type: 'broadcast', event: 'live_offer',
        payload: { to: viewerId, offer: pc.localDescription },
      }).catch(() => {});
    } catch (e) {
      console.warn('[LiveWebRTC host] Error creando offer:', e);
    }
  }, [liveId, externalStream]);

  useEffect(() => {
    if (!liveId || !active || !NativeRTC) return;

    const ch = supabase.channel(`live:${liveId}`, { config: { broadcast: { self: false } } })
      .on('broadcast', { event: 'live_join' }, ({ payload }: any) => {
        void createPeerForViewer(payload.viewerId);
      })
      .on('broadcast', { event: 'live_answer' }, async ({ payload }: any) => {
        const pc = peersRef.current.get(payload.from);
        if (!pc) return;
        try { await pc.setRemoteDescription(new NativeRTC.RTCSessionDescription(payload.answer)); } catch {}
      })
      .on('broadcast', { event: 'live_ice_viewer' }, async ({ payload }: any) => {
        const pc = peersRef.current.get(payload.from);
        if (!pc) return;
        try { await pc.addIceCandidate(new NativeRTC.RTCIceCandidate(payload.candidate)); } catch {}
      })
      .subscribe();

    channelRef.current = ch;

    return () => {
      peersRef.current.forEach(pc => { try { pc.close(); } catch {} });
      peersRef.current.clear();
      setViewerCount(0);
      supabase.removeChannel(ch).catch(() => {});
      channelRef.current = null;
    };
  }, [liveId, active]);

  return { viewerCount };
}

// ─────────────────────────────────────────────────────────────────
// ESPECTADOR
// ─────────────────────────────────────────────────────────────────
export function useViewerLiveWebRTC(
  liveId: string | null,
  viewerId: string | null,
  active: boolean,
) {
  const channelRef = useRef<any>(null);
  const pcRef      = useRef<any>(null);
  const [remoteStream, setRemoteStream] = useState<any>(null);
  const [connected,    setConnected]    = useState(false);

  useEffect(() => {
    if (!liveId || !viewerId || !active || !NativeRTC) return;

    const pc = new NativeRTC.RTCPeerConnection(STUN);
    pcRef.current = pc;

    pc.ontrack = (e: any) => {
      if (e.streams?.[0]) {
        setRemoteStream(e.streams[0]);
        setConnected(true);
      }
    };

    pc.onconnectionstatechange = () => {
      if (['disconnected', 'failed', 'closed'].includes(pc.connectionState)) setConnected(false);
      if (pc.connectionState === 'connected') setConnected(true);
    };

    pc.onicecandidate = (e: any) => {
      if (!e.candidate) return;
      channelRef.current?.send({
        type: 'broadcast', event: 'live_ice_viewer',
        payload: { from: viewerId, candidate: e.candidate },
      }).catch(() => {});
    };

    const ch = supabase.channel(`live:${liveId}`, { config: { broadcast: { self: false } } })
      .on('broadcast', { event: 'live_offer' }, async ({ payload }: any) => {
        if (payload.to !== viewerId) return;
        try {
          await pc.setRemoteDescription(new NativeRTC.RTCSessionDescription(payload.offer));
          const answer = await pc.createAnswer();
          await pc.setLocalDescription(answer);
          ch.send({
            type: 'broadcast', event: 'live_answer',
            payload: { from: viewerId, answer: pc.localDescription },
          }).catch(() => {});
        } catch (e) {
          console.warn('[LiveWebRTC viewer] Error procesando offer:', e);
        }
      })
      .on('broadcast', { event: 'live_ice_host' }, async ({ payload }: any) => {
        if (payload.to !== viewerId) return;
        try { await pc.addIceCandidate(new NativeRTC.RTCIceCandidate(payload.candidate)); } catch {}
      })
      .subscribe(() => {
        ch.send({
          type: 'broadcast', event: 'live_join',
          payload: { viewerId },
        }).catch(() => {});
      });

    channelRef.current = ch;

    return () => {
      try { pc.close(); } catch {}
      pcRef.current = null;
      supabase.removeChannel(ch).catch(() => {});
      channelRef.current = null;
      setRemoteStream(null);
      setConnected(false);
    };
  }, [liveId, viewerId, active]);

  return { remoteStream, connected };
}
