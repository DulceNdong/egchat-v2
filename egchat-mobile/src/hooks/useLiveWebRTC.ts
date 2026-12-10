/**
 * useLiveWebRTC — Streaming de vídeo en directo vía WebRTC peer-to-peer
 *
 * El anfitrión crea un RTCPeerConnection por cada espectador que entra.
 * El espectador crea una sola conexión con el anfitrión.
 * La señalización viaja por Supabase Realtime (canal `live:<liveId>`),
 * el mismo mecanismo que usan las llamadas.
 *
 * Limitación P2P: funciona bien hasta ~5 espectadores simultáneos.
 * Para escalar se necesita un SFU (Livekit, Mux, etc.).
 */
import { useEffect, useRef, useState, useCallback } from 'react';
import { Platform } from 'react-native';
import { supabase } from '../supabase';

// ── WebRTC nativo ─────────────────────────────────────────────────
let NativeRTC: any = null;
try {
  if (Platform.OS !== 'web') NativeRTC = require('react-native-webrtc');
} catch { NativeRTC = null; }

export const HAS_WEBRTC = !!NativeRTC;

const STUN = { iceServers: [{ urls: 'stun:stun.l.google.com:19302' }] };

// ─────────────────────────────────────────────────────────────────
// ANFITRIÓN
// ─────────────────────────────────────────────────────────────────
export function useHostLiveWebRTC(liveId: string | null, active: boolean) {
  const channelRef  = useRef<any>(null);
  const peersRef    = useRef<Map<string, any>>(new Map()); // viewerId → RTCPeerConnection
  const streamRef   = useRef<any>(null);
  const [localStream, setLocalStream] = useState<any>(null);
  const [viewerCount, setViewerCount] = useState(0);

  // Obtener stream local (cámara frontal + micrófono)
  const startLocalStream = useCallback(async () => {
    if (!NativeRTC || streamRef.current) return;
    try {
      const s = await NativeRTC.mediaDevices.getUserMedia({
        video: { facingMode: 'user', width: 640, height: 480 },
        audio: true,
      });
      streamRef.current = s;
      setLocalStream(s);
    } catch (e) {
      console.warn('[LiveWebRTC] No se pudo obtener stream local:', e);
    }
  }, []);

  const stopLocalStream = useCallback(() => {
    streamRef.current?.getTracks?.().forEach((t: any) => t.stop());
    streamRef.current = null;
    setLocalStream(null);
  }, []);

  // Crear RTCPeerConnection para un nuevo espectador
  const createPeerForViewer = useCallback(async (viewerId: string) => {
    if (!NativeRTC || !streamRef.current || !liveId) return;
    if (peersRef.current.has(viewerId)) return;

    const pc = new NativeRTC.RTCPeerConnection(STUN);
    peersRef.current.set(viewerId, pc);
    setViewerCount(peersRef.current.size);

    // Añadir tracks locales
    streamRef.current.getTracks().forEach((track: any) => {
      pc.addTrack(track, streamRef.current);
    });

    // Enviar candidatos ICE al espectador
    pc.onicecandidate = (e: any) => {
      if (!e.candidate || !channelRef.current) return;
      channelRef.current.send({
        type: 'broadcast',
        event: 'live_ice_host',
        payload: { to: viewerId, candidate: e.candidate },
      }).catch(() => {});
    };

    pc.onconnectionstatechange = () => {
      if (['disconnected', 'failed', 'closed'].includes(pc.connectionState)) {
        pc.close();
        peersRef.current.delete(viewerId);
        setViewerCount(peersRef.current.size);
      }
    };

    // Crear offer y enviarlo
    const offer = await pc.createOffer({});
    await pc.setLocalDescription(offer);

    channelRef.current?.send({
      type: 'broadcast',
      event: 'live_offer',
      payload: { to: viewerId, offer: pc.localDescription },
    }).catch(() => {});
  }, [liveId]);

  // Suscribirse al canal Realtime
  useEffect(() => {
    if (!liveId || !active || !NativeRTC) return;

    void startLocalStream();

    const ch = supabase.channel(`live:${liveId}`, { config: { broadcast: { self: false } } })
      // Espectador se une → crear peer
      .on('broadcast', { event: 'live_join' }, ({ payload }: any) => {
        void createPeerForViewer(payload.viewerId);
      })
      // Espectador envía answer
      .on('broadcast', { event: 'live_answer' }, async ({ payload }: any) => {
        const pc = peersRef.current.get(payload.from);
        if (!pc) return;
        try {
          await pc.setRemoteDescription(new NativeRTC.RTCSessionDescription(payload.answer));
        } catch {}
      })
      // Espectador envía candidatos ICE
      .on('broadcast', { event: 'live_ice_viewer' }, async ({ payload }: any) => {
        const pc = peersRef.current.get(payload.from);
        if (!pc) return;
        try {
          await pc.addIceCandidate(new NativeRTC.RTCIceCandidate(payload.candidate));
        } catch {}
      })
      .subscribe();

    channelRef.current = ch;

    return () => {
      peersRef.current.forEach(pc => pc.close());
      peersRef.current.clear();
      setViewerCount(0);
      supabase.removeChannel(ch).catch(() => {});
      channelRef.current = null;
      stopLocalStream();
    };
  }, [liveId, active]);

  return { localStream, viewerCount, stopLocalStream };
}

// ─────────────────────────────────────────────────────────────────
// ESPECTADOR
// ─────────────────────────────────────────────────────────────────
export function useViewerLiveWebRTC(liveId: string | null, viewerId: string | null, active: boolean) {
  const channelRef = useRef<any>(null);
  const pcRef      = useRef<any>(null);
  const [remoteStream, setRemoteStream] = useState<any>(null);
  const [connected,    setConnected]    = useState(false);

  useEffect(() => {
    if (!liveId || !viewerId || !active || !NativeRTC) return;

    const pc = new NativeRTC.RTCPeerConnection(STUN);
    pcRef.current = pc;

    // Recibir stream del anfitrión
    pc.ontrack = (e: any) => {
      if (e.streams?.[0]) {
        setRemoteStream(e.streams[0]);
        setConnected(true);
      }
    };

    pc.onconnectionstatechange = () => {
      if (['disconnected', 'failed', 'closed'].includes(pc.connectionState)) {
        setConnected(false);
      }
      if (pc.connectionState === 'connected') setConnected(true);
    };

    const ch = supabase.channel(`live:${liveId}`, { config: { broadcast: { self: false } } })
      // Recibir offer del anfitrión
      .on('broadcast', { event: 'live_offer' }, async ({ payload }: any) => {
        if (payload.to !== viewerId) return;
        try {
          await pc.setRemoteDescription(new NativeRTC.RTCSessionDescription(payload.offer));
          const answer = await pc.createAnswer();
          await pc.setLocalDescription(answer);
          ch.send({
            type: 'broadcast',
            event: 'live_answer',
            payload: { from: viewerId, answer: pc.localDescription },
          }).catch(() => {});
        } catch (e) {
          console.warn('[LiveWebRTC] Error procesando offer:', e);
        }
      })
      // Recibir candidatos ICE del anfitrión
      .on('broadcast', { event: 'live_ice_host' }, async ({ payload }: any) => {
        if (payload.to !== viewerId) return;
        try {
          await pc.addIceCandidate(new NativeRTC.RTCIceCandidate(payload.candidate));
        } catch {}
      })
      .subscribe(() => {
        // Una vez suscrito, avisar al anfitrión que entramos
        ch.send({
          type: 'broadcast',
          event: 'live_join',
          payload: { viewerId },
        }).catch(() => {});
      });

    // Enviar candidatos ICE al anfitrión
    pc.onicecandidate = (e: any) => {
      if (!e.candidate) return;
      ch.send({
        type: 'broadcast',
        event: 'live_ice_viewer',
        payload: { from: viewerId, candidate: e.candidate },
      }).catch(() => {});
    };

    channelRef.current = ch;

    return () => {
      pc.close();
      pcRef.current = null;
      supabase.removeChannel(ch).catch(() => {});
      channelRef.current = null;
      setRemoteStream(null);
      setConnected(false);
    };
  }, [liveId, viewerId, active]);

  return { remoteStream, connected };
}
