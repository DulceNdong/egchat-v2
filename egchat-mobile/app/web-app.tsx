/**
 * EGChat Web — layout 3 columnas estilo mockup profesional
 * Solo se renderiza en Platform.OS === 'web'
 * Lógica intacta: login (QR + contraseña), chats con polling,
 * cartera, LIA y sesión persistida.
 */
import React, { useState, useEffect, useRef, useCallback } from 'react';
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  StyleSheet,
  ScrollView,
  ActivityIndicator,
  Platform,
  Image,
} from 'react-native';
import { useRouter } from 'expo-router';
import { authAPI, chatAPI, walletAPI, liaAPI, getToken } from '../src/api';
import QRCodeLib from 'qrcode';
import { maxDigitos, nacionalLimpia, nacionalValida } from '../src/utils/phonePlan';

// ─── Paleta mockup ────────────────────────────────────────────────────────────
const C = {
  sidebar:   '#0d1b2e',
  panel:     '#111827',
  main:      '#0f172a',
  bg:        '#0f172a',
  card:      '#1e293b',
  hover:     '#1e2a3a',
  active:    'rgba(0,200,160,0.18)',
  accent:    '#00c8a0',
  accentDim: 'rgba(0,200,160,0.5)',
  red:       '#ef4444',
  green:     '#22c55e',
  blue:      '#3b82f6',
  purple:    '#8b5cf6',
  gold:      '#f59e0b',
  border:    'rgba(255,255,255,0.07)',
  text:      '#f1f5f9',
  textDim:   'rgba(241,245,249,0.55)',
  textFaint: 'rgba(241,245,249,0.3)',
};

const FONT = "system-ui, -apple-system, 'Segoe UI', Roboto, sans-serif";
const QR_API = 'https://egchat-api-xlxj.onrender.com';

// ─── Países ──────────────────────────────────────────────────────────────────
const PREFIXES = [
  { code: '+240', flag: '🇬🇶', name: 'Guinea Ecuatorial' },
  { code: '+237', flag: '🇨🇲', name: 'Camerún' },
  { code: '+241', flag: '🇬🇦', name: 'Gabón' },
  { code: '+242', flag: '🇨🇬', name: 'Congo' },
  { code: '+243', flag: '🇨🇩', name: 'RD Congo' },
  { code: '+236', flag: '🇨🇫', name: 'R. Centroafricana' },
  { code: '+235', flag: '🇹🇩', name: 'Chad' },
  { code: '+221', flag: '🇸🇳', name: 'Senegal' },
  { code: '+225', flag: '🇨🇮', name: 'Costa de Marfil' },
  { code: '+234', flag: '🇳🇬', name: 'Nigeria' },
  { code: '+244', flag: '🇦🇴', name: 'Angola' },
  { code: '+254', flag: '🇰🇪', name: 'Kenia' },
  { code: '+27',  flag: '🇿🇦', name: 'Sudáfrica' },
  { code: '+212', flag: '🇲🇦', name: 'Marruecos' },
  { code: '+20',  flag: '🇪🇬', name: 'Egipto' },
  { code: '+233', flag: '🇬🇭', name: 'Ghana' },
  { code: '+255', flag: '🇹🇿', name: 'Tanzania' },
  { code: '+256', flag: '🇺🇬', name: 'Uganda' },
  { code: '+251', flag: '🇪🇹', name: 'Etiopía' },
  { code: '+34',  flag: '🇪🇸', name: 'España' },
  { code: '+33',  flag: '🇫🇷', name: 'Francia' },
  { code: '+44',  flag: '🇬🇧', name: 'Reino Unido' },
  { code: '+49',  flag: '🇩🇪', name: 'Alemania' },
  { code: '+39',  flag: '🇮🇹', name: 'Italia' },
  { code: '+1',   flag: '🇺🇸', name: 'Estados Unidos' },
  { code: '+52',  flag: '🇲🇽', name: 'México' },
  { code: '+55',  flag: '🇧🇷', name: 'Brasil' },
  { code: '+57',  flag: '🇨🇴', name: 'Colombia' },
];

// ─── SVG icons ────────────────────────────────────────────────────────────────
const ICON_PATHS: Record<string, string> = {
  chat:     'M20 2H4c-1.1 0-2 .9-2 2v18l4-4h14c1.1 0 2-.9 2-2V4c0-1.1-.9-2-2-2z',
  phone:    'M6.6 10.8c1.4 2.8 3.8 5.1 6.6 6.6l2.2-2.2c.3-.3.7-.4 1-.2 1.1.4 2.3.6 3.6.6.6 0 1 .4 1 1V20c0 .6-.4 1-1 1-9.4 0-17-7.6-17-17 0-.6.4-1 1-1h3.5c.6 0 1 .4 1 1 0 1.3.2 2.5.6 3.6.1.3 0 .7-.2 1L6.6 10.8z',
  video:    'M17 10.5V7c0-.55-.45-1-1-1H4c-.55 0-1 .45-1 1v10c0 .55.45 1 1 1h12c.55 0 1-.45 1-1v-3.5l4 4v-11l-4 4z',
  more:     'M6 10c-1.1 0-2 .9-2 2s.9 2 2 2 2-.9 2-2-.9-2-2-2zm12 0c-1.1 0-2 .9-2 2s.9 2 2 2 2-.9 2-2-.9-2-2-2zm-6 0c-1.1 0-2 .9-2 2s.9 2 2 2 2-.9 2-2-.9-2-2-2z',
  wallet:   'M21 18v1c0 1.1-.9 2-2 2H5c-1.11 0-2-.9-2-2V5c0-1.1.89-2 2-2h14c1.1 0 2 .9 2 2v1h-9c-1.11 0-2 .9-2 2v8c0 1.1.89 2 2 2h9zm-9-2h10V8H12v8zm4-2.5c-.83 0-1.5-.67-1.5-1.5s.67-1.5 1.5-1.5 1.5.67 1.5 1.5-.67 1.5-1.5 1.5z',
  services: 'M4 8h4V4H4v4zm6 12h4v-4h-4v4zm-6 0h4v-4H4v4zm0-6h4v-4H4v4zm6 0h4v-4h-4v4zm6-10v4h4V4h-4zm-6 4h4V4h-4v4zm6 6h4v-4h-4v4zm0 6h4v-4h-4v4z',
  fun:      'M12 2C6.48 2 2 6.48 2 12s4.48 10 10 10 10-4.48 10-10S17.52 2 12 2zm-2 14.5v-9l6 4.5-6 4.5z',
  settings: 'M19.14 12.94c.04-.3.06-.61.06-.94 0-.32-.02-.64-.07-.94l2.03-1.58c.18-.14.23-.41.12-.61l-1.92-3.32c-.12-.22-.37-.29-.59-.22l-2.39.96c-.5-.38-1.03-.7-1.62-.94l-.36-2.54c-.04-.24-.24-.41-.48-.41h-3.84c-.24 0-.43.17-.47.41l-.36 2.54c-.59.24-1.13.57-1.62.94l-2.39-.96c-.22-.08-.47 0-.59.22L2.74 8.87c-.12.21-.08.47.12.61l2.03 1.58c-.05.3-.09.63-.09.94s.02.64.07.94l-2.03 1.58c-.18.14-.23.41-.12.61l1.92 3.32c.12.22.37.29.59.22l2.39-.96c.5.38 1.03.7 1.62.94l.36 2.54c.04.24.24.41.48.41h3.84c.24 0 .44-.17.47-.41l.36-2.54c.59-.24 1.13-.57 1.62-.94l2.39.96c.22.08.47 0 .59-.22l1.92-3.32c.12-.22.07-.47-.12-.61l-2.01-1.58zM12 15.6c-1.98 0-3.6-1.62-3.6-3.6s1.62-3.6 3.6-3.6 3.6 1.62 3.6 3.6-1.62 3.6-3.6 3.6z',
  help:     'M12 2C6.48 2 2 6.48 2 12s4.48 10 10 10 10-4.48 10-10S17.52 2 12 2zm1 17h-2v-2h2v2zm2.07-7.75l-.9.92C13.45 12.9 13 13.5 13 15h-2v-.5c0-1.1.45-2.1 1.17-2.83l1.24-1.26c.37-.36.59-.86.59-1.41 0-1.1-.9-2-2-2s-2 .9-2 2H8c0-2.21 1.79-4 4-4s4 1.79 4 4c0 .88-.36 1.68-.93 2.25z',
  search:   'M15.5 14h-.79l-.28-.27C15.41 12.59 16 11.11 16 9.5 16 5.91 13.09 3 9.5 3S3 5.91 3 9.5 5.91 16 9.5 16c1.61 0 3.09-.59 4.23-1.57l.27.28v.79l5 4.99L20.49 19l-4.99-5zm-6 0C7.01 14 5 11.99 5 9.5S7.01 5 9.5 5 14 7.01 14 9.5 11.99 14 9.5 14z',
  send:     'M2.01 21L23 12 2.01 3 2 10l15 2-15 2z',
  qr:       'M3 3h6v6H3V3zm2 2v2h2V5H5zm8-2h6v6h-6V3zm2 2v2h2V5h-2zM3 11h6v2H3v-2zm0 4h2v2H3v-2zm4 0h4v6H7v-6zm4-4h2v2h-2v-2zm2 2h6v2h-6v-2zm0 4h2v4h-2v-4zm4-6h2v6h-2V9zm2 6h2v2h-2v-2zM3 19h4v2H3v-2z',
  lock:     'M18 8h-1V6c0-2.76-2.24-5-5-5S7 3.24 7 6v2H6c-1.1 0-2 .9-2 2v10c0 1.1.9 2 2 2h12c1.1 0 2-.9 2-2V10c0-1.1-.9-2-2-2zm-6 9c-1.1 0-2-.9-2-2s.9-2 2-2 2 .9 2 2-.9 2-2 2zm3.1-9H8.9V6c0-1.71 1.39-3.1 3.1-3.1s3.1 1.39 3.1 3.1v2z',
  user:     'M12 12c2.21 0 4-1.79 4-4s-1.79-4-4-4-4 1.79-4 4 1.79 4 4 4zm0 2c-2.67 0-8 1.34-8 4v2h16v-2c0-2.66-5.33-4-8-4z',
  people:   'M16 11c1.66 0 3-1.34 3-3s-1.34-3-3-3-3 1.34-3 3 1.34 3 3 3zm-8 0c1.66 0 3-1.34 3-3S9.66 5 8 5 5 6.34 5 8s1.34 3 3 3zm0 2c-2.33 0-7 1.17-7 3.5V19h14v-2.5c0-2.33-4.67-3.5-7-3.5zm8 0c-.29 0-.62.02-.97.05 1.16.84 1.97 1.97 1.97 3.45V19h6v-2.5c0-2.33-4.67-3.5-7-3.5z',
  refresh:  'M17.65 6.35A7.958 7.958 0 0012 4c-4.42 0-7.99 3.58-7.99 8s3.57 8 7.99 8c3.73 0 6.84-2.55 7.73-6h-2.08A5.99 5.99 0 0112 18c-3.31 0-6-2.69-6-6s2.69-6 6-6c1.66 0 3.14.69 4.22 1.78L13 11h7V4l-2.35 2.35z',
  eye:      'M12 4.5C7 4.5 2.73 7.61 1 12c1.73 4.39 6 7.5 11 7.5s9.27-3.11 11-7.5c-1.73-4.39-6-7.5-11-7.5zM12 17c-2.76 0-5-2.24-5-5s2.24-5 5-5 5 2.24 5 5-2.24 5-5 5zm0-8c-1.66 0-3 1.34-3 3s1.34 3 3 3 3-1.34 3-3-1.34-3-3-3z',
  arrowUp:  'M12 4l-8 8h5v8h6v-8h5l-8-8z',
  arrowDown:'M12 20l8-8h-5V4H9v8H4l8 8z',
  qrScan:   'M9.5 6.5v3h-3v-3h3M11 5H5v6h6V5zm-1.5 9.5v3h-3v-3h3M11 13H5v6h6v-6zm6.5-6.5v3h-3v-3h3M19 5h-6v6h6V5zm-6 8h1.5v1.5H13V13zm1.5 1.5H16V16h-1.5v-1.5zM16 13h1.5v1.5H16V13zm-3 3h1.5v1.5H13V16zm1.5 1.5H16V19h-1.5v-1.5zM16 16h1.5v1.5H16V16zm1.5-1.5H19V16h-1.5v-1.5zm0 3H19V19h-1.5v-1.5zM22 7h-2V4h-3V2h5v5zm0 15v-5h-2v3h-3v2h5zM2 22h5v-2H4v-3H2v5zM2 2v5h2V4h3V2H2z',
  logout:   'M17 7l-1.41 1.41L18.17 11H8v2h10.17l-2.58 2.59L17 17l5-5zM4 5h8V3H4c-1.1 0-2 .9-2 2v14c0 1.1.9 2 2 2h8v-2H4V5z',
  bell:     'M12 22c1.1 0 2-.9 2-2h-4c0 1.1.9 2 2 2zm6-6v-5c0-3.07-1.63-5.64-4.5-6.32V4c0-.83-.67-1.5-1.5-1.5s-1.5.67-1.5 1.5v.68C7.64 5.36 6 7.92 6 11v5l-2 2v1h16v-1l-2-2z',
  shield:   'M12 1L3 5v6c0 5.55 3.84 10.74 9 12 5.16-1.26 9-6.45 9-12V5l-9-4z',
  globe:    'M12 2C6.48 2 2 6.48 2 12s4.48 10 10 10 10-4.48 10-10S17.52 2 12 2zm-1 17.93c-3.95-.49-7-3.85-7-7.93 0-.62.08-1.21.21-1.79L9 15v1c0 1.1.9 2 2 2v1.93zm6.9-2.54c-.26-.81-1-1.39-1.9-1.39h-1v-3c0-.55-.45-1-1-1H8v-2h2c.55 0 1-.45 1-1V7h2c1.1 0 2-.9 2-2v-.41c2.93 1.19 5 4.06 5 7.41 0 2.08-.8 3.97-2.1 5.39z',
};


// ─── Helper: render SVG or nothing ───────────────────────────────────────────
function SvgIcon({ d, size = 24, color = '#fff', style }: { d: string; size?: number; color?: string; style?: any }) {
  if (Platform.OS !== 'web') return null;
  return (
    // @ts-ignore
    <svg width={size} height={size} viewBox="0 0 24 24" fill={color} style={style}
      dangerouslySetInnerHTML={{ __html: `<path d="${d}"/>` }} />
  );
}

function Icon({ name, size = 20, color = C.accent }: { name: string; size?: number; color?: string }) {
  if (Platform.OS === 'web') {
    return <SvgIcon d={ICON_PATHS[name] || ICON_PATHS.chat} size={size} color={color} style={{ display: 'block', flexShrink: 0 }} />;
  }
  return <Text style={{ fontSize: size * 0.9, width: size, textAlign: 'center', color }}>•</Text>;
}

function WebStyle({ css }: { css: string }) {
  if (Platform.OS !== 'web') return null;
  return <style dangerouslySetInnerHTML={{ __html: css }} />;  // @ts-ignore
}

const GLOBAL_CSS = `
  * { box-sizing: border-box; }
  @keyframes egchat-spin { from { transform: rotate(0deg); } to { transform: rotate(360deg); } }
  .eg-spin { animation: egchat-spin 9s linear infinite; }
  ::-webkit-scrollbar { width: 5px; height: 5px; }
  ::-webkit-scrollbar-track { background: transparent; }
  ::-webkit-scrollbar-thumb { background: rgba(0,200,160,0.3); border-radius: 3px; }
  ::-webkit-scrollbar-thumb:hover { background: rgba(0,200,160,0.5); }
  select option { background: #1e293b; color: #f1f5f9; }
  ::selection { background: rgba(0,200,160,0.25); }
`;

// ─── Error helper ─────────────────────────────────────────────────────────────
function friendlyError(e: any, fallback: string): string {
  const raw = String(e?.message || e || '');
  if (/failed to fetch|network|networkerror|load failed/i.test(raw)) return 'No se pudo conectar. Revisa tu conexión.';
  if (/invalid|credenciales|incorrectas|401/i.test(raw)) return 'Credenciales incorrectas.';
  return fallback;
}

// ─── LogoImg ──────────────────────────────────────────────────────────────────
function LogoImg({ size = 40, spin = true, radius = '50%' }: { size?: number; spin?: boolean; radius?: string }) {
  const [failed, setFailed] = useState(false);
  if (Platform.OS === 'web' && !failed) {
    return (
      // @ts-ignore
      <img src="/egchat-logo.png?v=3" onError={() => setFailed(true)}
        className={spin ? 'eg-spin' : undefined}
        style={{ width: size, height: size, borderRadius: radius, objectFit: 'cover', display: 'block', flexShrink: 0 }}
        alt="EGChat" />
    );
  }
  return (
    <View style={{ width: size, height: size, borderRadius: size / 2, backgroundColor: C.card, alignItems: 'center', justifyContent: 'center' }}>
      <Text style={{ fontSize: size * 0.45 }}>💬</Text>
    </View>
  );
}

// ─── LIA Avatar ───────────────────────────────────────────────────────────────
function LiaAvatar({ size = 36 }: { size?: number }) {
  const [failed, setFailed] = useState(false);
  if (Platform.OS === 'web' && !failed) {
    return (
      // @ts-ignore
      <img src="/lia-avatar.jpg" onError={() => setFailed(true)}
        style={{ width: size, height: size, borderRadius: '50%', objectFit: 'cover', display: 'block', flexShrink: 0 }}
        alt="LIA" />
    );
  }
  return (
    <View style={{ width: size, height: size, borderRadius: size / 2, backgroundColor: C.purple, alignItems: 'center', justifyContent: 'center' }}>
      <Text style={{ color: '#fff', fontSize: Math.max(10, size * 0.3), fontWeight: '800' }}>LIA</Text>
    </View>
  );
}

// ─── Generic Avatar ───────────────────────────────────────────────────────────
function Avatar({ url, name, size = 36 }: { url?: string | null; name?: string; size?: number }) {
  const initials = (name || '?').split(' ').map(w => w[0]).join('').slice(0, 2).toUpperCase();
  if (url) {
    return <Image source={{ uri: url }} style={{ width: size, height: size, borderRadius: size / 2 }} />;
  }
  return (
    <View style={{ width: size, height: size, borderRadius: size / 2, backgroundColor: '#1a3a5c', alignItems: 'center', justifyContent: 'center' }}>
      <Text style={{ color: C.text, fontSize: size * 0.38, fontWeight: '700' }}>{initials}</Text>
    </View>
  );
}


// ─── QR Tab ───────────────────────────────────────────────────────────────────
function QRTab({ onLogin }: { onLogin: (user: any, token: string) => void }) {
  const [qrToken, setQrToken] = useState<string | null>(null);
  const [qrDataUrl, setQrDataUrl] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const canvasRef = useRef<any>(null);
  const pollRef = useRef<ReturnType<typeof setInterval> | null>(null);

  const generateQR = useCallback(async () => {
    setLoading(true);
    setError('');
    setQrToken(null);
    setQrDataUrl(null);
    let token: string;
    try {
      const res = await fetch(`${QR_API}/api/auth/qr/generate`, {
        method: 'POST',
        signal: AbortSignal.timeout(8000),
      });
      if (!res.ok) throw new Error('server_error');
      const data = await res.json();
      token = data.token || data.qr_token || data.id;
      if (!token) throw new Error('server_error');
    } catch {
      token = `egchat-web-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 9)}`;
    }
    setQrToken(token);
    if (Platform.OS === 'web') {
      try {
        const url = await QRCodeLib.toDataURL(`egchat://qr/${token}`, {
          width: 220, margin: 2,
          color: { dark: '#0f172a', light: '#FFFFFF' },
        });
        setQrDataUrl(url);
      } catch {
        setError('No se pudo generar el código. Inténtalo de nuevo.');
      }
    }
    setLoading(false);
  }, []);

  useEffect(() => {
    if (!qrToken || Platform.OS !== 'web') return;
    const draw = async () => {
      try {
        const QRCode = await import('qrcode');
        const canvas = canvasRef.current;
        if (canvas) {
          await QRCode.toCanvas(canvas, `egchat://qr/${qrToken}`, {
            width: 220, margin: 2,
            color: { dark: '#0f172a', light: '#FFFFFF' },
          });
        }
      } catch {
        if (canvasRef.current && (window as any).QRCode) {
          (window as any).QRCode.toCanvas(canvasRef.current, `egchat://qr/${qrToken}`,
            { width: 220, margin: 2, color: { dark: '#0f172a', light: '#FFFFFF' } }, () => {});
        }
      }
    };
    draw();
  }, [qrToken]);

  useEffect(() => {
    if (!qrToken) return;
    if (pollRef.current) clearInterval(pollRef.current);
    pollRef.current = setInterval(async () => {
      try {
        const res = await fetch(`${QR_API}/api/auth/qr/poll/${qrToken}`);
        if (!res.ok) return;
        const data = await res.json();
        if (data.status === 'confirmed' && data.token) {
          if (pollRef.current) clearInterval(pollRef.current);
          onLogin(data.user, data.token);
        } else if (data.status === 'expired') {
          if (pollRef.current) clearInterval(pollRef.current);
          setQrToken(null);
          setError('El código expiró. Genera uno nuevo.');
        }
      } catch {}
    }, 2000);
    return () => { if (pollRef.current) clearInterval(pollRef.current); };
  }, [qrToken, onLogin]);

  useEffect(() => { generateQR(); }, [generateQR]);

  return (
    <View style={{ alignItems: 'center', width: '100%' }}>
      {Platform.OS === 'web' ? (
        // @ts-ignore
        <div style={{ padding: 16, background: 'rgba(255,255,255,0.03)', borderRadius: 20, border: '1px solid rgba(255,255,255,0.08)', marginBottom: 18 }}>
          {/* @ts-ignore */}
          <div style={{ width: 252, height: 252, background: '#fff', borderRadius: 14, display: 'flex', alignItems: 'center', justifyContent: 'center', boxShadow: '0 6px 24px rgba(0,0,0,0.3)' }}>
            {loading && <ActivityIndicator color={C.accent} size="large" />}
            {!loading && qrDataUrl && (
              // @ts-ignore
              <img src={qrDataUrl} alt="QR EGChat" style={{ width: 220, height: 220, borderRadius: 10, display: 'block' }} />
            )}
            {!loading && !qrDataUrl && (
              <View style={{ alignItems: 'center', justifyContent: 'center' }}>
                <Icon name="qr" size={72} color="rgba(15,23,42,0.3)" />
              </View>
            )}
          </div>
        </div>
      ) : (
        <View style={{ width: 252, height: 252, backgroundColor: '#fff', borderRadius: 14, alignItems: 'center', justifyContent: 'center', marginBottom: 18 }}>
          {loading && <ActivityIndicator color={C.accent} size="large" />}
        </View>
      )}
      {error ? <Text style={{ color: C.red, fontSize: 13, marginBottom: 10, textAlign: 'center' }}>{error}</Text> : null}
      <View style={{ marginBottom: 16, width: '100%' }}>
        <Text style={{ color: C.textDim, fontSize: 13, textAlign: 'center', marginBottom: 4 }}>1. Abre EGChat en tu móvil</Text>
        <Text style={{ color: C.textDim, fontSize: 13, textAlign: 'center', marginBottom: 4 }}>2. Ve a Ajustes → Dispositivos vinculados</Text>
        <Text style={{ color: C.textDim, fontSize: 13, textAlign: 'center' }}>3. Escanea este código QR</Text>
      </View>
      <TouchableOpacity
        style={{ flexDirection: 'row', alignItems: 'center', gap: 8, paddingHorizontal: 20, paddingVertical: 9, backgroundColor: 'rgba(0,200,160,0.1)', borderRadius: 10, borderWidth: 1, borderColor: 'rgba(0,200,160,0.3)' }}
        onPress={generateQR}
      >
        <Icon name="refresh" size={16} color={C.accent} />
        <Text style={{ color: C.accent, fontSize: 13, fontWeight: '700' }}>Generar nuevo código</Text>
      </TouchableOpacity>
    </View>
  );
}

// ─── Password Tab ─────────────────────────────────────────────────────────────
function PasswordTab({ onLogin }: { onLogin: (user: any, token: string) => void }) {
  const [prefix, setPrefix] = useState('+240');
  const [phone, setPhone] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const max = maxDigitos(prefix);

  const handleLogin = async () => {
    const limpia = nacionalLimpia(prefix, phone);
    if (!nacionalValida(prefix, limpia)) { setError('Número de teléfono inválido'); return; }
    if (password.length < 4) { setError('Contraseña demasiado corta'); return; }
    setLoading(true);
    setError('');
    try {
      const full = `${prefix}${limpia}`;
      const res = await authAPI.login(full, password);
      if (res.token) {
        onLogin(res.user, res.token);
      } else {
        setError('Credenciales incorrectas. Inténtalo de nuevo.');
      }
    } catch (e: any) {
      setError(friendlyError(e, 'No se pudo iniciar sesión.'));
    } finally {
      setLoading(false);
    }
  };

  const inputStyle: any = {
    width: '100%', padding: '11px 14px', background: 'rgba(255,255,255,0.05)',
    border: '1px solid rgba(255,255,255,0.1)', borderRadius: 10, color: '#f1f5f9',
    fontSize: 15, fontFamily: FONT, outline: 'none', marginBottom: 14, transition: 'border-color 0.2s',
  };

  return (
    <View style={{ width: '100%' }}>
      {Platform.OS === 'web' ? (
        // @ts-ignore
        <div style={{ width: '100%' }}>
          {/* @ts-ignore */}
          <div style={{ color: C.textDim, fontSize: 11, fontWeight: 700, marginBottom: 7, textTransform: 'uppercase', letterSpacing: 0.8 }}>País</div>
          {/* @ts-ignore */}
          <select value={prefix} onChange={(e: any) => { setPrefix(e.target.value); setPhone(''); }}
            style={{ ...inputStyle, cursor: 'pointer' }}>
            {PREFIXES.map(p => (
              // @ts-ignore
              <option key={p.code} value={p.code}>{p.flag} {p.name} ({p.code})</option>
            ))}
          </select>
          {/* @ts-ignore */}
          <div style={{ color: C.textDim, fontSize: 11, fontWeight: 700, marginBottom: 7, textTransform: 'uppercase', letterSpacing: 0.8 }}>Teléfono</div>
          {/* @ts-ignore */}
          <div style={{ display: 'flex', gap: 8, marginBottom: 14 }}>
            {/* @ts-ignore */}
            <div style={{ padding: '11px 14px', background: 'rgba(255,255,255,0.05)', border: '1px solid rgba(255,255,255,0.1)', borderRadius: 10, color: '#f1f5f9', fontSize: 15, fontFamily: FONT, flexShrink: 0 }}>{prefix}</div>
            {/* @ts-ignore */}
            <input type="tel" value={phone}
              onChange={(e: any) => setPhone(e.target.value.replace(/\D/g, '').slice(0, max))}
              placeholder="000 000 000"
              style={{ ...inputStyle, flex: 1, marginBottom: 0 }} />
          </div>
          {/* @ts-ignore */}
          <div style={{ color: C.textDim, fontSize: 11, fontWeight: 700, marginBottom: 7, textTransform: 'uppercase', letterSpacing: 0.8 }}>Contraseña</div>
          {/* @ts-ignore */}
          <input type="password" value={password}
            onChange={(e: any) => setPassword(e.target.value)}
            onKeyDown={(e: any) => { if (e.key === 'Enter') handleLogin(); }}
            placeholder="••••••••"
            style={inputStyle} />
          {error ? (
            // @ts-ignore
            <div style={{ color: C.red, fontSize: 13, marginBottom: 12, textAlign: 'center' }}>{error}</div>
          ) : null}
          {/* @ts-ignore */}
          <button onClick={loading ? undefined : handleLogin} disabled={loading}
            style={{ width: '100%', padding: '13px 0', border: 'none', borderRadius: 12,
              background: loading ? 'rgba(255,255,255,0.08)' : 'linear-gradient(135deg,#00c8a0,#0099c8)',
              color: loading ? C.textDim : '#04121b', fontSize: 15, fontWeight: 700,
              fontFamily: FONT, cursor: loading ? 'default' : 'pointer',
              boxShadow: loading ? 'none' : '0 4px 16px rgba(0,200,160,0.3)',
              transition: 'all 0.2s', marginTop: 4 }}>
            {loading ? 'Conectando…' : 'Entrar'}
          </button>
        </div>
      ) : (
        <View>
          <TextInput style={{ backgroundColor: C.card, borderWidth: 1, borderColor: 'rgba(255,255,255,0.1)', borderRadius: 10, paddingHorizontal: 14, paddingVertical: 11, color: C.text, fontSize: 15, marginBottom: 14 }}
            placeholder="Teléfono" placeholderTextColor={C.textFaint} value={phone}
            onChangeText={v => setPhone(v.replace(/\D/g, '').slice(0, max))} keyboardType="phone-pad" />
          <TextInput style={{ backgroundColor: C.card, borderWidth: 1, borderColor: 'rgba(255,255,255,0.1)', borderRadius: 10, paddingHorizontal: 14, paddingVertical: 11, color: C.text, fontSize: 15, marginBottom: 14 }}
            placeholder="Contraseña" placeholderTextColor={C.textFaint} secureTextEntry value={password} onChangeText={setPassword} />
          {error ? <Text style={{ color: C.red, fontSize: 13, marginBottom: 10, textAlign: 'center' }}>{error}</Text> : null}
          <TouchableOpacity style={{ borderRadius: 12, paddingVertical: 14, alignItems: 'center', backgroundColor: C.accent }} onPress={handleLogin} disabled={loading}>
            <Text style={{ color: '#04121b', fontWeight: '800', fontSize: 16 }}>{loading ? 'Conectando…' : 'Entrar'}</Text>
          </TouchableOpacity>
        </View>
      )}
    </View>
  );
}


// ─── Login Screen ─────────────────────────────────────────────────────────────
function LoginScreen({ onLogin }: { onLogin: (user: any) => void }) {
  const [tab, setTab] = useState<'pass' | 'qr'>('pass');

  const handleLogin = useCallback(async (user: any, token: string) => {
    if (token && Platform.OS === 'web') {
      try { localStorage.setItem('egchat_token', token); } catch {}
    }
    onLogin(user);
  }, [onLogin]);

  return (
    <View style={{ flex: 1, backgroundColor: C.bg, alignItems: 'center', justifyContent: 'center', minHeight: 600 }}>
      {Platform.OS === 'web' && (
        // @ts-ignore
        <div style={{ position: 'fixed', inset: 0, background: 'radial-gradient(ellipse at 20% 20%,rgba(0,200,160,0.07) 0%,transparent 50%), radial-gradient(ellipse at 80% 80%,rgba(59,130,246,0.07) 0%,transparent 50%), linear-gradient(160deg,#0d1b2e 0%,#0f172a 60%,#0a1628 100%)', zIndex: -1 }} />
      )}
      <WebStyle css={GLOBAL_CSS} />
      {Platform.OS === 'web' ? (
        // @ts-ignore
        <div style={{ background: 'rgba(17,24,39,0.95)', backdropFilter: 'blur(20px)', borderRadius: 24, padding: 40, width: 400, maxWidth: '90vw', border: '1px solid rgba(255,255,255,0.08)', boxShadow: '0 24px 64px rgba(0,0,0,0.5)', display: 'flex', flexDirection: 'column', alignItems: 'center', fontFamily: FONT }}>
          {/* Logo */}
          {/* @ts-ignore */}
          <div style={{ marginBottom: 18 }}>
            <LogoImg size={72} />
          </div>
          {/* @ts-ignore */}
          <div style={{ fontSize: 28, fontWeight: 800, letterSpacing: -0.5, marginBottom: 6, background: 'linear-gradient(135deg,#00c8a0,#3b82f6)', WebkitBackgroundClip: 'text', WebkitTextFillColor: 'transparent', backgroundClip: 'text' }}>EGChat</div>
          {/* @ts-ignore */}
          <div style={{ color: C.textDim, fontSize: 14, marginBottom: 28 }}>Tu plataforma de pagos y mensajes</div>
          {/* Tabs */}
          {/* @ts-ignore */}
          <div style={{ display: 'flex', background: 'rgba(255,255,255,0.05)', borderRadius: 12, padding: 4, marginBottom: 24, width: '100%', gap: 4 }}>
            {(['pass', 'qr'] as const).map(t => (
              // @ts-ignore
              <button key={t} onClick={() => setTab(t)} style={{ flex: 1, padding: '9px 0', border: 'none', borderRadius: 9, cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 7, fontFamily: FONT, fontSize: 13, fontWeight: 600, transition: 'all 0.2s',
                background: tab === t ? 'rgba(0,200,160,0.15)' : 'transparent',
                color: tab === t ? '#f1f5f9' : C.textDim,
                borderWidth: tab === t ? 1 : 0,
                borderStyle: 'solid',
                borderColor: tab === t ? 'rgba(0,200,160,0.3)' : 'transparent' }}>
                <SvgIcon d={ICON_PATHS[t === 'pass' ? 'lock' : 'qr']} size={15} color={tab === t ? C.accent : C.textDim} />
                {t === 'pass' ? 'Contraseña' : 'Código QR'}
              </button>
            ))}
          </div>
          {tab === 'pass' ? <PasswordTab onLogin={handleLogin} /> : <QRTab onLogin={handleLogin} />}
          {/* @ts-ignore */}
          <div style={{ color: C.textFaint, fontSize: 12, marginTop: 20 }}>¿No tienes cuenta? Descarga la app móvil</div>
        </div>
      ) : (
        <View style={{ backgroundColor: 'rgba(17,24,39,0.95)', borderRadius: 24, padding: 32, width: 360, maxWidth: '90%', borderWidth: 1, borderColor: 'rgba(255,255,255,0.08)', alignItems: 'center' }}>
          <LogoImg size={64} />
          <Text style={{ color: C.text, fontSize: 26, fontWeight: '800', marginTop: 14, marginBottom: 6 }}>EGChat</Text>
          <Text style={{ color: C.textDim, fontSize: 14, marginBottom: 24 }}>Tu plataforma de pagos y mensajes</Text>
          <PasswordTab onLogin={handleLogin} />
        </View>
      )}
    </View>
  );
}

// ─── Chat list item ───────────────────────────────────────────────────────────
function ChatListItem({ chat, active, onPress }: { chat: any; active: boolean; onPress: () => void }) {
  const name = chat.name || chat.other_user?.full_name || 'Chat';
  const avatar = chat.avatar_url || chat.other_user?.avatar_url;
  const lastMsg = chat.last_message?.text || '';
  const unread = chat.unread_count || 0;
  const time = chat.last_message?.created_at
    ? new Date(chat.last_message.created_at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
    : '';

  if (Platform.OS === 'web') {
    return (
      // @ts-ignore
      <div onClick={onPress} style={{
        display: 'flex', alignItems: 'center', padding: '12px 16px', cursor: 'pointer',
        background: active ? 'rgba(0,200,160,0.1)' : 'transparent',
        borderLeft: active ? '3px solid #00c8a0' : '3px solid transparent',
        transition: 'background 0.15s',
      }}
        onMouseEnter={(e: any) => { if (!active) e.currentTarget.style.background = 'rgba(255,255,255,0.04)'; }}
        onMouseLeave={(e: any) => { if (!active) e.currentTarget.style.background = 'transparent'; }}>
        <Avatar url={avatar} name={name} size={42} />
        {/* @ts-ignore */}
        <div style={{ flex: 1, marginLeft: 12, minWidth: 0 }}>
          {/* @ts-ignore */}
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 3 }}>
            {/* @ts-ignore */}
            <div style={{ color: active ? '#fff' : '#f1f5f9', fontSize: 14, fontWeight: 600, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', flex: 1 }}>{name}</div>
            {/* @ts-ignore */}
            <div style={{ color: 'rgba(241,245,249,0.35)', fontSize: 11, marginLeft: 8, flexShrink: 0 }}>{time}</div>
          </div>
          {/* @ts-ignore */}
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            {/* @ts-ignore */}
            <div style={{ color: 'rgba(241,245,249,0.5)', fontSize: 12, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', flex: 1 }}>{lastMsg}</div>
            {unread > 0 && (
              // @ts-ignore
              <div style={{ background: '#ef4444', borderRadius: 10, minWidth: 20, height: 20, display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 11, fontWeight: 700, color: '#fff', padding: '0 5px', marginLeft: 8, flexShrink: 0 }}>
                {unread > 99 ? '99+' : unread}
              </div>
            )}
          </div>
        </div>
      </div>
    );
  }

  return (
    <TouchableOpacity style={{ flexDirection: 'row', alignItems: 'center', padding: 12, paddingHorizontal: 14, borderBottomWidth: 1, borderBottomColor: C.border, backgroundColor: active ? 'rgba(0,200,160,0.1)' : 'transparent' }}
      onPress={onPress} activeOpacity={0.8}>
      <Avatar url={avatar} name={name} size={42} />
      <View style={{ flex: 1, marginLeft: 12 }}>
        <View style={{ flexDirection: 'row', justifyContent: 'space-between', marginBottom: 3 }}>
          <Text style={{ color: C.text, fontSize: 14, fontWeight: '600', flex: 1 }} numberOfLines={1}>{name}</Text>
          <Text style={{ color: C.textFaint, fontSize: 11 }}>{time}</Text>
        </View>
        <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
          <Text style={{ color: C.textDim, fontSize: 12, flex: 1 }} numberOfLines={1}>{lastMsg}</Text>
          {unread > 0 && (
            <View style={{ backgroundColor: C.red, borderRadius: 10, minWidth: 20, height: 20, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 5, marginLeft: 6 }}>
              <Text style={{ color: '#fff', fontSize: 11, fontWeight: '700' }}>{unread > 99 ? '99+' : unread}</Text>
            </View>
          )}
        </View>
      </View>
    </TouchableOpacity>
  );
}


// ─── Message bubble ───────────────────────────────────────────────────────────
function MsgBubble({ msg, isMine }: { msg: any; isMine: boolean }) {
  const time = msg.created_at
    ? new Date(msg.created_at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
    : '';

  if (Platform.OS === 'web') {
    return (
      // @ts-ignore
      <div style={{ display: 'flex', justifyContent: isMine ? 'flex-end' : 'flex-start', margin: '3px 0' }}>
        {/* @ts-ignore */}
        <div style={{ maxWidth: '65%', padding: '10px 14px',
          borderRadius: isMine ? '16px 16px 4px 16px' : '16px 16px 16px 4px',
          background: isMine ? '#00c8a0' : 'rgba(255,255,255,0.08)',
          color: isMine ? '#04121b' : '#f1f5f9',
          fontFamily: FONT, fontSize: 14, lineHeight: '20px' }}>
          {/* @ts-ignore */}
          <div style={{ whiteSpace: 'pre-wrap', fontWeight: isMine ? 500 : 400 }}>{msg.text || msg.content || ''}</div>
          {/* @ts-ignore */}
          <div style={{ fontSize: 10, textAlign: 'right', marginTop: 3, opacity: 0.6 }}>{time}</div>
        </div>
      </div>
    );
  }

  return (
    <View style={{ maxWidth: '65%' as any, marginVertical: 3, paddingHorizontal: 14, paddingVertical: 9, borderRadius: 14,
      alignSelf: isMine ? 'flex-end' : 'flex-start',
      backgroundColor: isMine ? C.accent : 'rgba(255,255,255,0.08)' }}>
      <Text style={{ color: isMine ? '#04121b' : C.text, fontSize: 14, lineHeight: 20 }}>{msg.text || msg.content || ''}</Text>
      <Text style={{ color: isMine ? 'rgba(4,18,27,0.6)' : C.textFaint, fontSize: 10, textAlign: 'right', marginTop: 3 }}>{time}</Text>
    </View>
  );
}

// ─── Chat panel (right column) ────────────────────────────────────────────────
function ChatPanel({ chat, userId }: { chat: any; userId: string }) {
  const [messages, setMessages] = useState<any[]>([]);
  const [text, setText] = useState('');
  const [sending, setSending] = useState(false);
  const scrollRef = useRef<ScrollView>(null);
  const msgEndRef = useRef<any>(null);

  const fetchMessages = useCallback(async () => {
    if (!chat?.id) return;
    try {
      const msgs = await chatAPI.getMessages(chat.id, 1, 50);
      setMessages(Array.isArray(msgs) ? msgs : []);
      setTimeout(() => {
        scrollRef.current?.scrollToEnd({ animated: false });
        if (Platform.OS === 'web' && msgEndRef.current) {
          msgEndRef.current.scrollIntoView({ behavior: 'smooth' });
        }
      }, 100);
    } catch {}
  }, [chat?.id]);

  useEffect(() => { fetchMessages(); }, [fetchMessages]);
  useEffect(() => {
    const iv = setInterval(fetchMessages, 4000);
    return () => clearInterval(iv);
  }, [fetchMessages]);

  const sendMsg = async () => {
    if (!text.trim() || !chat?.id || sending) return;
    setSending(true);
    const payload = text.trim();
    setText('');
    try {
      await chatAPI.sendMessage(chat.id, { text: payload });
      await fetchMessages();
    } catch {}
    setSending(false);
  };

  const chatName = chat?.name || chat?.other_user?.full_name || 'Chat';
  const chatAvatar = chat?.avatar_url || chat?.other_user?.avatar_url;
  const isGroup = chat?.type === 'group';

  if (Platform.OS === 'web') {
    return (
      // @ts-ignore
      <div style={{ flex: 1, display: 'flex', flexDirection: 'column', background: C.main, height: '100%' }}>
        {/* Header */}
        {/* @ts-ignore */}
        <div style={{ display: 'flex', alignItems: 'center', padding: '14px 20px', borderBottom: `1px solid ${C.border}`, background: '#111827', flexShrink: 0 }}>
          <Avatar url={chatAvatar} name={chatName} size={40} />
          {/* @ts-ignore */}
          <div style={{ marginLeft: 12, flex: 1 }}>
            {/* @ts-ignore */}
            <div style={{ color: '#f1f5f9', fontSize: 15, fontWeight: 700, fontFamily: FONT }}>{chatName}</div>
            {/* @ts-ignore */}
            <div style={{ display: 'flex', alignItems: 'center', gap: 5, marginTop: 2 }}>
              {/* @ts-ignore */}
              <div style={{ width: 7, height: 7, borderRadius: '50%', background: C.green }} />
              {/* @ts-ignore */}
              <div style={{ color: C.textDim, fontSize: 12, fontFamily: FONT }}>
                {isGroup ? `${chat?.member_count || ''} miembros` : 'En línea'}
              </div>
            </div>
          </div>
          {/* Action icons */}
          {/* @ts-ignore */}
          <div style={{ display: 'flex', gap: 8 }}>
            {[{ n: 'video', t: 'Videollamada' }, { n: 'phone', t: 'Llamada' }, { n: 'more', t: 'Más' }].map(a => (
              // @ts-ignore
              <div key={a.n} title={a.t} style={{ width: 36, height: 36, borderRadius: 10, background: 'rgba(255,255,255,0.05)', border: '1px solid rgba(255,255,255,0.08)', display: 'flex', alignItems: 'center', justifyContent: 'center', cursor: 'pointer', transition: 'background 0.15s' }}
                onMouseEnter={(e: any) => e.currentTarget.style.background = 'rgba(255,255,255,0.1)'}
                onMouseLeave={(e: any) => e.currentTarget.style.background = 'rgba(255,255,255,0.05)'}>
                <SvgIcon d={ICON_PATHS[a.n]} size={18} color={C.textDim} />
              </div>
            ))}
          </div>
        </div>
        {/* Messages */}
        {/* @ts-ignore */}
        <div style={{ flex: 1, overflowY: 'auto', padding: '18px 24px', display: 'flex', flexDirection: 'column' }}>
          {messages.map((m, i) => <MsgBubble key={m.id || i} msg={m} isMine={m.sender_id === userId} />)}
          {/* @ts-ignore */}
          <div ref={msgEndRef} />
        </div>
        {/* Input */}
        {/* @ts-ignore */}
        <div style={{ display: 'flex', alignItems: 'center', padding: '14px 20px', borderTop: `1px solid ${C.border}`, background: '#111827', gap: 10, flexShrink: 0 }}>
          {/* @ts-ignore */}
          <input value={text} onChange={(e: any) => setText(e.target.value)}
            onKeyDown={(e: any) => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); sendMsg(); } }}
            placeholder="Escribe un mensaje..."
            style={{ flex: 1, background: 'rgba(255,255,255,0.06)', border: '1px solid rgba(255,255,255,0.1)', borderRadius: 22, padding: '11px 18px', color: '#f1f5f9', fontSize: 14, fontFamily: FONT, outline: 'none' }} />
          {/* @ts-ignore */}
          <button onClick={sendMsg} disabled={!text.trim() || sending}
            style={{ width: 42, height: 42, borderRadius: 14, background: (text.trim() && !sending) ? '#00c8a0' : 'rgba(0,200,160,0.3)', border: 'none', cursor: (text.trim() && !sending) ? 'pointer' : 'default', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0, transition: 'background 0.2s' }}>
            <SvgIcon d={ICON_PATHS.send} size={16} color={(text.trim() && !sending) ? '#04121b' : 'rgba(241,245,249,0.4)'} />
          </button>
        </div>
      </div>
    );
  }

  return (
    <View style={{ flex: 1, flexDirection: 'column', backgroundColor: C.main }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', padding: 14, paddingHorizontal: 20, backgroundColor: C.panel, borderBottomWidth: 1, borderBottomColor: C.border }}>
        <Avatar url={chatAvatar} name={chatName} size={38} />
        <View style={{ marginLeft: 12, flex: 1 }}>
          <Text style={{ color: C.text, fontSize: 15, fontWeight: '700' }}>{chatName}</Text>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 5, marginTop: 2 }}>
            <View style={{ width: 7, height: 7, borderRadius: 4, backgroundColor: C.green }} />
            <Text style={{ color: C.textDim, fontSize: 12 }}>En línea</Text>
          </View>
        </View>
      </View>
      <ScrollView ref={scrollRef} style={{ flex: 1, paddingHorizontal: 20 }} contentContainerStyle={{ paddingVertical: 18 }}>
        {messages.map((m, i) => <MsgBubble key={m.id || i} msg={m} isMine={m.sender_id === userId} />)}
      </ScrollView>
      <View style={{ flexDirection: 'row', alignItems: 'center', padding: 14, paddingHorizontal: 20, backgroundColor: C.panel, borderTopWidth: 1, borderTopColor: C.border, gap: 10 }}>
        <TextInput style={{ flex: 1, backgroundColor: 'rgba(255,255,255,0.06)', borderWidth: 1, borderColor: 'rgba(255,255,255,0.1)', borderRadius: 22, paddingHorizontal: 16, paddingVertical: 11, color: C.text, fontSize: 14, maxHeight: 100 }}
          placeholder="Escribe un mensaje..." placeholderTextColor={C.textFaint} value={text} onChangeText={setText} multiline />
        <TouchableOpacity style={{ width: 42, height: 42, borderRadius: 14, backgroundColor: text.trim() ? C.accent : 'rgba(0,200,160,0.3)', alignItems: 'center', justifyContent: 'center' }}
          onPress={sendMsg} disabled={!text.trim() || sending}>
          <Icon name="send" size={16} color={text.trim() ? '#04121b' : 'rgba(241,245,249,0.4)'} />
        </TouchableOpacity>
      </View>
    </View>
  );
}


// ─── Chats Section (3-col: sidebar + list 340px + main) ──────────────────────
function ChatsSection({ userId }: { userId: string }) {
  const [chats, setChats] = useState<any[]>([]);
  const [active, setActive] = useState<any>(null);
  const [query, setQuery] = useState('');

  useEffect(() => {
    const load = async () => {
      try {
        const list = await chatAPI.getChats();
        const arr = Array.isArray(list) ? list : [];
        setChats(arr);
        if (!active && arr.length > 0) setActive(arr[0]);
      } catch {}
    };
    load();
    const iv = setInterval(load, 10000);
    return () => clearInterval(iv);
  }, []);

  const q = query.trim().toLowerCase();
  const visible = q
    ? chats.filter(c => {
        const name = (c.name || c.other_user?.full_name || '').toLowerCase();
        const last = (c.last_message?.text || '').toLowerCase();
        return name.includes(q) || last.includes(q);
      })
    : chats;

  if (Platform.OS === 'web') {
    return (
      // @ts-ignore
      <div style={{ display: 'flex', flex: 1, height: '100%', overflow: 'hidden' }}>
        {/* Chat list panel 340px */}
        {/* @ts-ignore */}
        <div style={{ width: 340, flexShrink: 0, background: '#111827', borderRight: `1px solid ${C.border}`, display: 'flex', flexDirection: 'column' }}>
          {/* Header */}
          {/* @ts-ignore */}
          <div style={{ padding: '16px 18px', borderBottom: `1px solid ${C.border}`, display: 'flex', alignItems: 'center', gap: 10, flexShrink: 0 }}>
            {/* @ts-ignore */}
            <div style={{ color: '#f1f5f9', fontSize: 17, fontWeight: 800, flex: 1, fontFamily: FONT }}>Mensajes</div>
            {/* @ts-ignore */}
            <div style={{ background: 'rgba(0,200,160,0.15)', borderRadius: 8, padding: '2px 8px', color: C.accent, fontSize: 12, fontWeight: 700, fontFamily: FONT }}>{visible.length}</div>
          </div>
          {/* Search */}
          {/* @ts-ignore */}
          <div style={{ padding: '10px 14px', flexShrink: 0 }}>
            {/* @ts-ignore */}
            <div style={{ display: 'flex', alignItems: 'center', gap: 8, background: 'rgba(255,255,255,0.05)', borderRadius: 10, border: '1px solid rgba(255,255,255,0.08)', padding: '8px 12px' }}>
              <SvgIcon d={ICON_PATHS.search} size={16} color={C.textFaint} />
              {/* @ts-ignore */}
              <input value={query} onChange={(e: any) => setQuery(e.target.value)} placeholder="Buscar conversación"
                style={{ flex: 1, background: 'transparent', border: 'none', color: '#f1f5f9', fontSize: 13, fontFamily: FONT, outline: 'none' }} />
            </div>
          </div>
          {/* List */}
          {/* @ts-ignore */}
          <div style={{ flex: 1, overflowY: 'auto' }}>
            {visible.length === 0 && (
              // @ts-ignore
              <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', marginTop: 48, gap: 10 }}>
                <SvgIcon d={ICON_PATHS.chat} size={34} color={C.textFaint} />
                {/* @ts-ignore */}
                <div style={{ color: C.textDim, fontSize: 14, fontFamily: FONT }}>{q ? 'Sin resultados' : 'No hay chats aún'}</div>
              </div>
            )}
            {visible.map(c => (
              <ChatListItem key={c.id} chat={c} active={active?.id === c.id} onPress={() => setActive(c)} />
            ))}
          </div>
        </div>
        {/* Main chat window */}
        {/* @ts-ignore */}
        <div style={{ flex: 1, display: 'flex', flexDirection: 'column', background: C.main, minWidth: 0 }}>
          {active ? (
            <ChatPanel chat={active} userId={userId} />
          ) : (
            // @ts-ignore
            <div style={{ flex: 1, display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center' }}>
              {/* @ts-ignore */}
              <div style={{ padding: 22, borderRadius: 32, background: 'rgba(255,255,255,0.04)', border: `1px solid ${C.border}`, marginBottom: 18 }}>
                <LogoImg size={80} spin={false} radius="24px" />
              </div>
              {/* @ts-ignore */}
              <div style={{ color: C.text, fontSize: 16, fontWeight: 600, fontFamily: FONT }}>Selecciona una conversación</div>
              {/* @ts-ignore */}
              <div style={{ color: C.textFaint, fontSize: 13, marginTop: 6, fontFamily: FONT }}>o empieza una nueva desde tu móvil</div>
            </div>
          )}
        </div>
      </div>
    );
  }

  return (
    <View style={{ flex: 1, flexDirection: 'row' }}>
      <View style={{ width: 300, backgroundColor: C.panel, borderRightWidth: 1, borderRightColor: C.border }}>
        <View style={{ padding: 16, borderBottomWidth: 1, borderBottomColor: C.border }}>
          <Text style={{ color: C.text, fontSize: 17, fontWeight: '800' }}>Mensajes</Text>
        </View>
        <ScrollView style={{ flex: 1 }}>
          {visible.map(c => <ChatListItem key={c.id} chat={c} active={active?.id === c.id} onPress={() => setActive(c)} />)}
        </ScrollView>
      </View>
      <View style={{ flex: 1 }}>
        {active ? <ChatPanel chat={active} userId={userId} /> : (
          <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center' }}>
            <Text style={{ color: C.textDim, fontSize: 15 }}>Selecciona una conversación</Text>
          </View>
        )}
      </View>
    </View>
  );
}


// ─── EGPay Section ────────────────────────────────────────────────────────────
function WalletSection() {
  const [balance, setBalance] = useState<number | null>(null);
  const [currency, setCurrency] = useState('XAF');
  const [txs, setTxs] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [hideBalance, setHideBalance] = useState(false);

  useEffect(() => {
    const load = async () => {
      try {
        const b = await walletAPI.getBalance();
        setBalance(b.balance);
        setCurrency(b.currency || 'XAF');
        const t = await walletAPI.getTransactions(1);
        setTxs(Array.isArray(t.transactions) ? t.transactions.slice(0, 20) : []);
      } catch {}
      setLoading(false);
    };
    load();
  }, []);

  const fmtAmount = (n: number) =>
    new Intl.NumberFormat('es-GQ', { style: 'decimal', minimumFractionDigits: 0 }).format(Math.abs(n));

  const EGPayBtns = [
    { label: 'Enviar',       icon: 'arrowUp',   bg: 'linear-gradient(135deg,#00c8a0,#0099c8)', glow: 'rgba(0,200,160,0.3)' },
    { label: 'Recibir',      icon: 'arrowDown',  bg: 'linear-gradient(135deg,#3b82f6,#1d4ed8)', glow: 'rgba(59,130,246,0.3)' },
    { label: 'Pagar con QR', icon: 'qrScan',     bg: 'linear-gradient(135deg,#8b5cf6,#6d28d9)', glow: 'rgba(139,92,246,0.3)' },
    { label: 'Recargar',     icon: 'arrowDown',  bg: 'linear-gradient(135deg,#f59e0b,#d97706)', glow: 'rgba(245,158,11,0.3)' },
  ];

  if (Platform.OS === 'web') {
    return (
      // @ts-ignore
      <div style={{ flex: 1, overflowY: 'auto', padding: '28px 32px', background: C.main, fontFamily: FONT }}>
        {/* Header */}
        {/* @ts-ignore */}
        <div style={{ marginBottom: 24 }}>
          {/* @ts-ignore */}
          <div style={{ color: '#f1f5f9', fontSize: 22, fontWeight: 800, letterSpacing: -0.4 }}>EGPay</div>
          {/* @ts-ignore */}
          <div style={{ color: C.textDim, fontSize: 14, marginTop: 4 }}>Tu cartera digital segura</div>
        </div>
        {/* Balance card */}
        {/* @ts-ignore */}
        <div style={{ background: 'linear-gradient(135deg,#1e3a5f,#0f2a45)', borderRadius: 20, padding: '28px 28px', marginBottom: 24, border: '1px solid rgba(0,200,160,0.2)', position: 'relative', overflow: 'hidden' }}>
          {/* @ts-ignore */}
          <div style={{ position: 'absolute', right: -30, top: -30, width: 180, height: 180, borderRadius: '50%', background: 'rgba(0,200,160,0.06)' }} />
          {/* @ts-ignore */}
          <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 12 }}>
            <SvgIcon d={ICON_PATHS.wallet} size={18} color="rgba(241,245,249,0.7)" />
            {/* @ts-ignore */}
            <div style={{ color: 'rgba(241,245,249,0.7)', fontSize: 13, fontWeight: 600, letterSpacing: 0.5 }}>SALDO DISPONIBLE</div>
            {/* @ts-ignore */}
            <div onClick={() => setHideBalance(h => !h)} style={{ marginLeft: 'auto', cursor: 'pointer', display: 'flex', alignItems: 'center', opacity: 0.6 }}>
              <SvgIcon d={ICON_PATHS.eye} size={18} color="rgba(241,245,249,0.7)" />
            </div>
          </div>
          {/* @ts-ignore */}
          <div style={{ color: '#fff', fontSize: 44, fontWeight: 800, letterSpacing: -1.5, fontFamily: FONT }}>
            {loading ? '—' : hideBalance ? '• • • • •' : `${fmtAmount(balance ?? 0)} ${currency}`}
          </div>
          {/* @ts-ignore */}
          <div style={{ color: 'rgba(241,245,249,0.5)', fontSize: 12, marginTop: 8 }}>Cartera EGChat · disponible al instante</div>
        </div>
        {/* 4 action buttons */}
        {/* @ts-ignore */}
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4,1fr)', gap: 12, marginBottom: 28 }}>
          {EGPayBtns.map(b => (
            // @ts-ignore
            <div key={b.label} style={{ padding: '14px 8px', borderRadius: 14, background: b.bg, display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 8, cursor: 'pointer', boxShadow: `0 4px 16px ${b.glow}`, transition: 'transform 0.15s, box-shadow 0.15s' }}
              onMouseEnter={(e: any) => { e.currentTarget.style.transform = 'translateY(-2px)'; e.currentTarget.style.boxShadow = `0 8px 24px ${b.glow}`; }}
              onMouseLeave={(e: any) => { e.currentTarget.style.transform = ''; e.currentTarget.style.boxShadow = `0 4px 16px ${b.glow}`; }}>
              <SvgIcon d={ICON_PATHS[b.icon] || ICON_PATHS.arrowUp} size={22} color="#fff" />
              {/* @ts-ignore */}
              <div style={{ color: '#fff', fontSize: 12, fontWeight: 700, textAlign: 'center', fontFamily: FONT }}>{b.label}</div>
            </div>
          ))}
        </div>
        {/* Transactions */}
        {/* @ts-ignore */}
        <div style={{ color: '#f1f5f9', fontSize: 15, fontWeight: 700, marginBottom: 14 }}>Últimas transacciones</div>
        {loading && <ActivityIndicator color={C.accent} style={{ marginTop: 20 }} />}
        {txs.map((tx, i) => {
          const isOut = tx.amount < 0 || tx.type === 'debit' || tx.direction === 'out';
          const amt = typeof tx.amount === 'number' ? tx.amount : 0;
          const date = tx.created_at ? new Date(tx.created_at).toLocaleDateString('es-GQ') : '';
          return (
            // @ts-ignore
            <div key={tx.id || i} style={{ display: 'flex', alignItems: 'center', background: 'rgba(255,255,255,0.04)', borderRadius: 14, padding: '14px 16px', marginBottom: 10, border: '1px solid rgba(255,255,255,0.06)' }}>
              {/* @ts-ignore */}
              <div style={{ width: 42, height: 42, borderRadius: 13, background: isOut ? 'rgba(239,68,68,0.1)' : 'rgba(0,200,160,0.1)', display: 'flex', alignItems: 'center', justifyContent: 'center', marginRight: 14, flexShrink: 0 }}>
                <SvgIcon d={ICON_PATHS[isOut ? 'arrowUp' : 'arrowDown']} size={20} color={isOut ? C.red : C.accent} />
              </div>
              {/* @ts-ignore */}
              <div style={{ flex: 1, minWidth: 0 }}>
                {/* @ts-ignore */}
                <div style={{ color: '#f1f5f9', fontSize: 14, fontWeight: 600, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                  {tx.description || tx.concept || (isOut ? 'Envío' : 'Recarga')}
                </div>
                {/* @ts-ignore */}
                <div style={{ color: C.textFaint, fontSize: 12, marginTop: 2 }}>{date}</div>
              </div>
              {/* @ts-ignore */}
              <div style={{ color: isOut ? C.red : C.accent, fontSize: 14, fontWeight: 700, flexShrink: 0 }}>
                {isOut ? '−' : '+'}{fmtAmount(Math.abs(amt))} {tx.currency || currency}
              </div>
            </div>
          );
        })}
        {!loading && txs.length === 0 && (
          // @ts-ignore
          <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', marginTop: 48, gap: 10 }}>
            <SvgIcon d={ICON_PATHS.wallet} size={36} color={C.textFaint} />
            {/* @ts-ignore */}
            <div style={{ color: C.textDim, fontSize: 14, fontFamily: FONT }}>No hay transacciones</div>
          </div>
        )}
      </div>
    );
  }

  return (
    <ScrollView style={{ flex: 1, padding: 24 }}>
      <Text style={{ color: C.text, fontSize: 22, fontWeight: '800', marginBottom: 4 }}>EGPay</Text>
      <Text style={{ color: C.textDim, fontSize: 14, marginBottom: 24 }}>Tu cartera digital segura</Text>
      <View style={{ backgroundColor: '#1e3a5f', borderRadius: 20, padding: 28, marginBottom: 24 }}>
        <Text style={{ color: 'rgba(241,245,249,0.7)', fontSize: 13, fontWeight: '600', marginBottom: 12 }}>SALDO DISPONIBLE</Text>
        <Text style={{ color: '#fff', fontSize: 40, fontWeight: '800' }}>{loading ? '—' : `${fmtAmount(balance ?? 0)} ${currency}`}</Text>
      </View>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 10, marginBottom: 24 }}>
        {EGPayBtns.map(b => (
          <TouchableOpacity key={b.label} style={{ flex: 1, minWidth: 130, backgroundColor: C.accent, borderRadius: 14, padding: 14, alignItems: 'center' }}>
            <Text style={{ color: '#04121b', fontWeight: '700', fontSize: 14 }}>{b.label}</Text>
          </TouchableOpacity>
        ))}
      </View>
      {txs.map((tx, i) => {
        const isOut = tx.amount < 0 || tx.type === 'debit' || tx.direction === 'out';
        return (
          <View key={tx.id || i} style={{ flexDirection: 'row', alignItems: 'center', backgroundColor: 'rgba(255,255,255,0.04)', borderRadius: 14, padding: 14, marginBottom: 10 }}>
            <Text style={{ flex: 1, color: C.text, fontSize: 14 }}>{tx.description || (isOut ? 'Envío' : 'Recarga')}</Text>
            <Text style={{ color: isOut ? C.red : C.accent, fontWeight: '700' }}>{isOut ? '−' : '+'}{Math.abs(tx.amount)}</Text>
          </View>
        );
      })}
    </ScrollView>
  );
}


// ─── LIA Section ─────────────────────────────────────────────────────────────
function LiaSection() {
  const [messages, setMessages] = useState<{ role: 'user' | 'assistant'; content: string }[]>([]);
  const [input, setInput] = useState('');
  const [loading, setLoading] = useState(false);
  const scrollRef = useRef<ScrollView>(null);
  const msgEndRef = useRef<any>(null);

  useEffect(() => {
    const loadHistory = async () => {
      try {
        const h = await liaAPI.history(20);
        if (h.messages && h.messages.length > 0) {
          setMessages(h.messages.map((m: any) => ({ role: m.role, content: m.content })));
        }
      } catch {}
    };
    loadHistory();
  }, []);

  const send = async () => {
    if (!input.trim() || loading) return;
    const userMsg = input.trim();
    setInput('');
    setMessages(prev => [...prev, { role: 'user', content: userMsg }]);
    setLoading(true);
    setTimeout(() => {
      scrollRef.current?.scrollToEnd({ animated: true });
      if (Platform.OS === 'web' && msgEndRef.current) msgEndRef.current.scrollIntoView({ behavior: 'smooth' });
    }, 50);
    try {
      const res = await liaAPI.chat(userMsg, messages.slice(-10));
      setMessages(prev => [...prev, { role: 'assistant', content: res.reply }]);
      setTimeout(() => {
        scrollRef.current?.scrollToEnd({ animated: true });
        if (Platform.OS === 'web' && msgEndRef.current) msgEndRef.current.scrollIntoView({ behavior: 'smooth' });
      }, 50);
    } catch {
      setMessages(prev => [...prev, { role: 'assistant', content: 'Lo siento, no pude responder ahora mismo.' }]);
    }
    setLoading(false);
  };

  if (Platform.OS === 'web') {
    return (
      // @ts-ignore
      <div style={{ flex: 1, display: 'flex', flexDirection: 'column', background: C.main, height: '100%', fontFamily: FONT }}>
        {/* LIA header */}
        {/* @ts-ignore */}
        <div style={{ display: 'flex', alignItems: 'center', padding: '16px 22px', background: 'linear-gradient(135deg,#4c1d95,#6d28d9)', borderBottom: `1px solid rgba(139,92,246,0.3)`, flexShrink: 0 }}>
          <LiaAvatar size={44} />
          {/* @ts-ignore */}
          <div style={{ marginLeft: 12 }}>
            {/* @ts-ignore */}
            <div style={{ color: '#fff', fontSize: 16, fontWeight: 800 }}>LIA</div>
            {/* @ts-ignore */}
            <div style={{ color: 'rgba(255,255,255,0.75)', fontSize: 12, marginTop: 2 }}>Tu asistente inteligente de EGChat</div>
          </div>
        </div>
        {/* Messages */}
        {/* @ts-ignore */}
        <div style={{ flex: 1, overflowY: 'auto', padding: '18px 24px', display: 'flex', flexDirection: 'column', gap: 8 }}>
          {messages.length === 0 && (
            // @ts-ignore
            <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', marginTop: 48, gap: 12 }}>
              <LiaAvatar size={64} />
              {/* @ts-ignore */}
              <div style={{ color: '#f1f5f9', fontSize: 18, fontWeight: 700 }}>Hola, soy LIA</div>
              {/* @ts-ignore */}
              <div style={{ color: C.textDim, fontSize: 14, textAlign: 'center', maxWidth: 320, lineHeight: 1.6 }}>Pregúntame lo que necesites: saldos, transferencias, contactos o ayuda con la app.</div>
            </div>
          )}
          {messages.map((m, i) => (
            // @ts-ignore
            <div key={i} style={{ display: 'flex', justifyContent: m.role === 'user' ? 'flex-end' : 'flex-start', alignItems: 'flex-end', gap: 8 }}>
              {m.role === 'assistant' && (
                // @ts-ignore
                <div style={{ flexShrink: 0 }}>
                  <LiaAvatar size={28} />
                </div>
              )}
              {/* @ts-ignore */}
              <div style={{ maxWidth: '70%', padding: '10px 14px',
                borderRadius: m.role === 'user' ? '16px 16px 4px 16px' : '16px 16px 16px 4px',
                background: m.role === 'user' ? 'rgba(0,200,160,0.15)' : 'linear-gradient(135deg,#4c1d95,#6d28d9)',
                color: '#f1f5f9', fontSize: 14, lineHeight: '21px', whiteSpace: 'pre-wrap' }}>
                {m.content}
              </div>
            </div>
          ))}
          {loading && (
            // @ts-ignore
            <div style={{ display: 'flex', alignItems: 'flex-end', gap: 8 }}>
              <LiaAvatar size={28} />
              {/* @ts-ignore */}
              <div style={{ padding: '12px 16px', background: 'linear-gradient(135deg,#4c1d95,#6d28d9)', borderRadius: '16px 16px 16px 4px', display: 'flex', gap: 5 }}>
                {[0,1,2].map(j => (
                  // @ts-ignore
                  <div key={j} style={{ width: 6, height: 6, borderRadius: '50%', background: 'rgba(255,255,255,0.7)', animation: `pulse 1.2s ${j*0.2}s infinite` }} />
                ))}
              </div>
            </div>
          )}
          {/* @ts-ignore */}
          <div ref={msgEndRef} />
        </div>
        {/* Input */}
        {/* @ts-ignore */}
        <div style={{ display: 'flex', alignItems: 'center', padding: '14px 20px', borderTop: `1px solid ${C.border}`, background: '#111827', gap: 10, flexShrink: 0 }}>
          {/* @ts-ignore */}
          <input value={input} onChange={(e: any) => setInput(e.target.value)}
            onKeyDown={(e: any) => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); send(); } }}
            placeholder="Pregunta a LIA…"
            style={{ flex: 1, background: 'rgba(255,255,255,0.06)', border: '1px solid rgba(139,92,246,0.3)', borderRadius: 22, padding: '11px 18px', color: '#f1f5f9', fontSize: 14, fontFamily: FONT, outline: 'none' }} />
          {/* @ts-ignore */}
          <button onClick={send} disabled={loading || !input.trim()}
            style={{ width: 42, height: 42, borderRadius: 14, background: (input.trim() && !loading) ? 'linear-gradient(135deg,#8b5cf6,#6d28d9)' : 'rgba(139,92,246,0.3)', border: 'none', cursor: (input.trim() && !loading) ? 'pointer' : 'default', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0, transition: 'background 0.2s' }}>
            <SvgIcon d={ICON_PATHS.send} size={16} color="#fff" />
          </button>
        </div>
      </div>
    );
  }

  return (
    <View style={{ flex: 1, flexDirection: 'column', backgroundColor: C.main }}>
      <View style={{ padding: 16, paddingHorizontal: 20, backgroundColor: C.purple, borderBottomWidth: 1, borderBottomColor: 'rgba(139,92,246,0.3)' }}>
        <Text style={{ color: '#fff', fontSize: 16, fontWeight: '800' }}>LIA</Text>
        <Text style={{ color: 'rgba(255,255,255,0.75)', fontSize: 12, marginTop: 2 }}>Asistente de EGChat</Text>
      </View>
      <ScrollView ref={scrollRef} style={{ flex: 1, paddingHorizontal: 20 }} contentContainerStyle={{ paddingVertical: 18 }}>
        {messages.map((m, i) => (
          <View key={i} style={{ maxWidth: '70%' as any, marginVertical: 4, paddingHorizontal: 14, paddingVertical: 10, borderRadius: 14, alignSelf: m.role === 'user' ? 'flex-end' : 'flex-start', backgroundColor: m.role === 'user' ? 'rgba(0,200,160,0.15)' : C.purple }}>
            <Text style={{ color: C.text, fontSize: 14, lineHeight: 21 }}>{m.content}</Text>
          </View>
        ))}
      </ScrollView>
      <View style={{ flexDirection: 'row', alignItems: 'center', padding: 14, paddingHorizontal: 20, borderTopWidth: 1, borderTopColor: C.border, gap: 10 }}>
        <TextInput style={{ flex: 1, backgroundColor: 'rgba(255,255,255,0.06)', borderWidth: 1, borderColor: 'rgba(139,92,246,0.3)', borderRadius: 22, paddingHorizontal: 16, paddingVertical: 11, color: C.text, fontSize: 14, maxHeight: 100 }}
          placeholder="Pregunta a LIA…" placeholderTextColor={C.textFaint} value={input} onChangeText={setInput} multiline />
        <TouchableOpacity style={{ width: 42, height: 42, borderRadius: 14, backgroundColor: C.purple, alignItems: 'center', justifyContent: 'center' }}
          onPress={send} disabled={loading || !input.trim()}>
          <Icon name="send" size={16} color="#fff" />
        </TouchableOpacity>
      </View>
    </View>
  );
}


// ─── Services Section ─────────────────────────────────────────────────────────
const SERVICES_GRID = [
  { id: 'taxi',      emoji: '🚕', name: 'MiTaxi',       sub: 'Pide un taxi',       bg: '#fef3c7', accent: '#d97706' },
  { id: 'tv',        emoji: '📺', name: 'TV & Canales',  sub: 'Entretenimiento',    bg: '#dbeafe', accent: '#2563eb' },
  { id: 'educacion', emoji: '🎓', name: 'Educación',     sub: 'Cursos y recursos',  bg: '#d1fae5', accent: '#059669' },
  { id: 'pagos',     emoji: '💳', name: 'Pagos',         sub: 'Facturas y servicios',bg: '#ede9fe', accent: '#7c3aed' },
  { id: 'viajes',    emoji: '✈️',  name: 'Viajes',        sub: 'Vuelos y hoteles',   bg: '#e0f2fe', accent: '#0284c7' },
  { id: 'salud',     emoji: '🏥', name: 'Salud',         sub: 'Médicos y farmacias',bg: '#fce7f3', accent: '#db2777' },
  { id: 'admin',     emoji: '🏛️', name: 'Administración',sub: 'Trámites oficiales', bg: '#f1f5f9', accent: '#475569' },
  { id: 'mas',       emoji: '➕', name: 'Más servicios', sub: 'Ver todo',           bg: '#f0fdf4', accent: '#16a34a' },
];

function ServicesSection() {
  if (Platform.OS === 'web') {
    return (
      // @ts-ignore
      <div style={{ flex: 1, overflowY: 'auto', padding: '28px 32px', background: C.main, fontFamily: FONT }}>
        {/* @ts-ignore */}
        <div style={{ color: '#f1f5f9', fontSize: 22, fontWeight: 800, letterSpacing: -0.4, marginBottom: 4 }}>Servicios</div>
        {/* @ts-ignore */}
        <div style={{ color: C.textDim, fontSize: 14, marginBottom: 28 }}>Todo lo que necesitas en un solo lugar</div>
        {/* @ts-ignore */}
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(180px,1fr))', gap: 16 }}>
          {SERVICES_GRID.map(s => (
            // @ts-ignore
            <div key={s.id} style={{ background: 'rgba(255,255,255,0.04)', border: '1px solid rgba(255,255,255,0.08)', borderRadius: 18, padding: '24px 18px', display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 12, cursor: 'pointer', transition: 'all 0.2s' }}
              onMouseEnter={(e: any) => { e.currentTarget.style.transform = 'translateY(-3px)'; e.currentTarget.style.borderColor = s.accent + '55'; e.currentTarget.style.background = 'rgba(255,255,255,0.07)'; }}
              onMouseLeave={(e: any) => { e.currentTarget.style.transform = ''; e.currentTarget.style.borderColor = 'rgba(255,255,255,0.08)'; e.currentTarget.style.background = 'rgba(255,255,255,0.04)'; }}>
              {/* @ts-ignore */}
              <div style={{ width: 60, height: 60, borderRadius: 18, background: s.bg + '22', border: `1.5px solid ${s.accent}33`, display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 30 }}>
                {s.emoji}
              </div>
              {/* @ts-ignore */}
              <div style={{ textAlign: 'center' }}>
                {/* @ts-ignore */}
                <div style={{ color: '#f1f5f9', fontSize: 14, fontWeight: 700, marginBottom: 4 }}>{s.name}</div>
                {/* @ts-ignore */}
                <div style={{ color: C.textDim, fontSize: 12 }}>{s.sub}</div>
              </div>
            </div>
          ))}
        </div>
      </div>
    );
  }

  return (
    <ScrollView style={{ flex: 1, padding: 24 }}>
      <Text style={{ color: C.text, fontSize: 22, fontWeight: '800', marginBottom: 4 }}>Servicios</Text>
      <Text style={{ color: C.textDim, fontSize: 14, marginBottom: 24 }}>Todo lo que necesitas en un solo lugar</Text>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 14 }}>
        {SERVICES_GRID.map(s => (
          <View key={s.id} style={{ width: '45%', backgroundColor: 'rgba(255,255,255,0.04)', borderRadius: 18, padding: 20, alignItems: 'center', marginBottom: 4 }}>
            <Text style={{ fontSize: 32, marginBottom: 10 }}>{s.emoji}</Text>
            <Text style={{ color: C.text, fontSize: 14, fontWeight: '700', textAlign: 'center', marginBottom: 4 }}>{s.name}</Text>
            <Text style={{ color: C.textDim, fontSize: 12, textAlign: 'center' }}>{s.sub}</Text>
          </View>
        ))}
      </View>
    </ScrollView>
  );
}

// ─── Djangue Section (preserved) ─────────────────────────────────────────────
function DjangueSection() {
  const [groups, setGroups] = React.useState<any[]>([]);
  const [loading, setLoading] = React.useState(true);
  React.useEffect(() => {
    const API = 'https://egchat-api-xlxj.onrender.com';
    getToken().then(token => {
      if (!token) { setLoading(false); return; }
      fetch(`${API}/api/djangue/my-list`, { headers: { Authorization: `Bearer ${token}` } })
        .then(r => r.json()).then(d => { setGroups(Array.isArray(d) ? d : []); setLoading(false); })
        .catch(() => setLoading(false));
    });
  }, []);
  if (Platform.OS !== 'web') return null;
  return (
    // @ts-ignore
    <div style={{ flex: 1, overflowY: 'auto', padding: '28px 32px', background: C.main, fontFamily: FONT }}>
      {/* @ts-ignore */}
      <div style={{ color: '#f1f5f9', fontSize: 22, fontWeight: 800, marginBottom: 4 }}>Djangue</div>
      {/* @ts-ignore */}
      <div style={{ color: C.textDim, fontSize: 14, marginBottom: 28 }}>Tandas y grupos de ahorro digitales</div>
      {loading ? <ActivityIndicator color="#00c8a0" style={{ marginTop: 40 }} /> : groups.length === 0 ? (
        // @ts-ignore
        <div style={{ textAlign: 'center', padding: '48px 24px', background: 'rgba(255,255,255,0.04)', borderRadius: 20, border: '1px solid rgba(255,255,255,0.08)' }}>
          {/* @ts-ignore */}
          <div style={{ fontSize: 48, marginBottom: 16 }}>🤝</div>
          {/* @ts-ignore */}
          <div style={{ color: '#f1f5f9', fontSize: 18, fontWeight: 700, marginBottom: 8 }}>Sin grupos Djangue</div>
          {/* @ts-ignore */}
          <div style={{ color: 'rgba(241,245,249,0.5)', fontSize: 14 }}>Crea o únete a un grupo desde la app móvil.</div>
        </div>
      ) : (
        // @ts-ignore
        <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
          {groups.map((g: any, i: number) => (
            // @ts-ignore
            <div key={i} style={{ background: 'rgba(255,255,255,0.04)', borderRadius: 16, padding: '18px 20px', border: '1px solid rgba(255,255,255,0.08)', display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
              {/* @ts-ignore */}
              <div>
                {/* @ts-ignore */}
                <div style={{ color: '#f1f5f9', fontWeight: 700, fontSize: 15, marginBottom: 4 }}>{g.name || 'Grupo Djangue'}</div>
                {/* @ts-ignore */}
                <div style={{ color: 'rgba(241,245,249,0.5)', fontSize: 13 }}>Turno: {g.current_turn || '—'} · {g.members_count || 0} miembros</div>
              </div>
              {/* @ts-ignore */}
              <div style={{ background: 'linear-gradient(135deg,#00c8a0,#0099c8)', borderRadius: 10, padding: '6px 14px', color: '#fff', fontSize: 12, fontWeight: 700 }}>{g.status || 'activo'}</div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

// ─── Mini-Apps Section ────────────────────────────────────────────────────────
const MINI_APPS = [
  { id: 'supermercado', emoji: '🛒', name: 'Supermercado', color: '#059669' },
  { id: 'comida', emoji: '🍔', name: 'Comida a domicilio', color: '#dc2626' },
  { id: 'juegos', emoji: '🎮', name: 'Juegos', color: '#7c3aed' },
  { id: 'musica', emoji: '🎵', name: 'Música', color: '#d97706' },
  { id: 'noticias', emoji: '📰', name: 'Noticias GQ', color: '#2563eb' },
  { id: 'farmacia', emoji: '💊', name: 'Farmacia', color: '#dc2626' },
  { id: 'educacion', emoji: '🎓', name: 'Educación', color: '#7c3aed' },
  { id: 'transporte', emoji: '🚌', name: 'Transporte', color: '#d97706' },
];

function MiniAppsSection() {
  if (Platform.OS !== 'web') return null;
  return (
    // @ts-ignore
    <div style={{ flex: 1, overflowY: 'auto', padding: '28px 32px', background: C.main, fontFamily: FONT }}>
      {/* @ts-ignore */}
      <div style={{ color: '#f1f5f9', fontSize: 22, fontWeight: 800, marginBottom: 4 }}>Mini-Apps</div>
      {/* @ts-ignore */}
      <div style={{ color: C.textDim, fontSize: 14, marginBottom: 28 }}>Aplicaciones integradas en EGChat</div>
      {/* @ts-ignore */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(150px,1fr))', gap: 16 }}>
        {MINI_APPS.map(app => (
          // @ts-ignore
          <div key={app.id} style={{ background: 'rgba(255,255,255,0.04)', border: '1px solid rgba(255,255,255,0.08)', borderRadius: 18, padding: '24px 12px', display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 12, cursor: 'pointer', transition: 'all 0.2s' }}
            onMouseEnter={(e: any) => { e.currentTarget.style.transform = 'translateY(-3px)'; e.currentTarget.style.borderColor = app.color + '55'; }}
            onMouseLeave={(e: any) => { e.currentTarget.style.transform = ''; e.currentTarget.style.borderColor = 'rgba(255,255,255,0.08)'; }}>
            {/* @ts-ignore */}
            <div style={{ width: 56, height: 56, borderRadius: 16, background: app.color + '22', border: `1.5px solid ${app.color}55`, display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 28 }}>{app.emoji}</div>
            {/* @ts-ignore */}
            <div style={{ color: '#f1f5f9', fontSize: 13, fontWeight: 600, textAlign: 'center' }}>{app.name}</div>
          </div>
        ))}
      </div>
    </div>
  );
}


// ─── Settings / Profile Section ───────────────────────────────────────────────
const PROFILE_OPTS = [
  { label: 'Información Personal', emoji: '👤', desc: 'Nombre, foto, estado' },
  { label: 'Notificaciones',       emoji: '🔔', desc: 'Alertas y sonidos' },
  { label: 'Privacidad y Seguridad', emoji: '🛡️', desc: 'Contraseña y permisos' },
  { label: 'Idioma',               emoji: '🌍', desc: 'ES · FR · EN · PT' },
  { label: 'Tema',                 emoji: '🎨', desc: 'Claro / Oscuro / Sistema' },
];

function SettingsSection({ user, onLogout }: { user: any; onLogout: () => void }) {
  const name = user?.full_name || 'Usuario';
  const phone = user?.phone || '';
  const email = user?.email || '';
  const avatar = user?.avatar_url;

  if (Platform.OS === 'web') {
    return (
      // @ts-ignore
      <div style={{ flex: 1, overflowY: 'auto', padding: '28px 32px', background: C.main, fontFamily: FONT }}>
        {/* Profile card */}
        {/* @ts-ignore */}
        <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', padding: '32px 24px', background: 'rgba(255,255,255,0.04)', borderRadius: 24, border: '1px solid rgba(255,255,255,0.08)', marginBottom: 28 }}>
          {/* Avatar */}
          {/* @ts-ignore */}
          <div style={{ position: 'relative', marginBottom: 16 }}>
            {/* @ts-ignore */}
            <div style={{ width: 90, height: 90, borderRadius: '50%', overflow: 'hidden', border: '3px solid rgba(0,200,160,0.4)', background: 'linear-gradient(135deg,#00c8a0,#3b82f6)', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
              {avatar
                // @ts-ignore
                ? <img src={avatar} style={{ width: 90, height: 90, objectFit: 'cover' }} />
                // @ts-ignore
                : <span style={{ color: '#fff', fontWeight: 800, fontSize: 36 }}>{(name[0] || '?').toUpperCase()}</span>}
            </div>
          </div>
          {/* @ts-ignore */}
          <div style={{ color: '#f1f5f9', fontSize: 22, fontWeight: 800, marginBottom: 4, textAlign: 'center' }}>{name}</div>
          {phone && (
            // @ts-ignore
            <div style={{ color: C.textDim, fontSize: 14, marginBottom: 4 }}>{phone}</div>
          )}
          {email && (
            // @ts-ignore
            <div style={{ color: C.textDim, fontSize: 14, marginBottom: 12 }}>{email}</div>
          )}
          {/* Premium badge */}
          {/* @ts-ignore */}
          <div style={{ display: 'inline-flex', alignItems: 'center', gap: 5, background: 'linear-gradient(135deg,rgba(245,158,11,0.2),rgba(217,119,6,0.2))', border: '1px solid rgba(245,158,11,0.4)', borderRadius: 999, padding: '5px 14px' }}>
            {/* @ts-ignore */}
            <span style={{ fontSize: 14 }}>⭐</span>
            {/* @ts-ignore */}
            <span style={{ color: '#f59e0b', fontSize: 13, fontWeight: 700 }}>Premium</span>
          </div>
        </div>
        {/* Options list */}
        {/* @ts-ignore */}
        <div style={{ background: 'rgba(255,255,255,0.04)', borderRadius: 18, border: '1px solid rgba(255,255,255,0.08)', overflow: 'hidden', marginBottom: 16 }}>
          {PROFILE_OPTS.map((opt, i) => (
            // @ts-ignore
            <div key={i} style={{ display: 'flex', alignItems: 'center', padding: '16px 20px', cursor: 'pointer', borderBottom: i < PROFILE_OPTS.length - 1 ? '1px solid rgba(255,255,255,0.05)' : 'none', transition: 'background 0.15s' }}
              onMouseEnter={(e: any) => e.currentTarget.style.background = 'rgba(255,255,255,0.04)'}
              onMouseLeave={(e: any) => e.currentTarget.style.background = 'transparent'}>
              {/* @ts-ignore */}
              <div style={{ fontSize: 20, width: 32, textAlign: 'center', marginRight: 14 }}>{opt.emoji}</div>
              {/* @ts-ignore */}
              <div style={{ flex: 1 }}>
                {/* @ts-ignore */}
                <div style={{ color: '#f1f5f9', fontSize: 14, fontWeight: 600 }}>{opt.label}</div>
                {/* @ts-ignore */}
                <div style={{ color: C.textDim, fontSize: 12, marginTop: 2 }}>{opt.desc}</div>
              </div>
              {/* @ts-ignore */}
              <div style={{ color: 'rgba(241,245,249,0.3)', fontSize: 18 }}>›</div>
            </div>
          ))}
        </div>
        {/* Logout */}
        {/* @ts-ignore */}
        <button onClick={onLogout} style={{ width: '100%', padding: '14px', borderRadius: 14, border: '1px solid rgba(239,68,68,0.3)', background: 'rgba(239,68,68,0.08)', color: '#ef4444', fontSize: 15, fontWeight: 700, cursor: 'pointer', transition: 'background 0.2s', fontFamily: FONT }}
          onMouseEnter={(e: any) => { e.currentTarget.style.background = 'rgba(239,68,68,0.15)'; }}
          onMouseLeave={(e: any) => { e.currentTarget.style.background = 'rgba(239,68,68,0.08)'; }}>
          Cerrar sesión
        </button>
      </div>
    );
  }

  return (
    <ScrollView style={{ flex: 1, padding: 24 }}>
      <View style={{ alignItems: 'center', marginBottom: 28 }}>
        <View style={{ width: 80, height: 80, borderRadius: 40, backgroundColor: '#1a3a5c', alignItems: 'center', justifyContent: 'center', marginBottom: 12 }}>
          <Text style={{ color: '#fff', fontSize: 32, fontWeight: '800' }}>{(name[0] || '?').toUpperCase()}</Text>
        </View>
        <Text style={{ color: C.text, fontSize: 20, fontWeight: '800', marginBottom: 4 }}>{name}</Text>
        {phone ? <Text style={{ color: C.textDim, fontSize: 14, marginBottom: 4 }}>{phone}</Text> : null}
      </View>
      {PROFILE_OPTS.map((opt, i) => (
        <View key={i} style={{ flexDirection: 'row', alignItems: 'center', padding: 16, backgroundColor: 'rgba(255,255,255,0.04)', borderRadius: 14, marginBottom: 8 }}>
          <Text style={{ fontSize: 20, marginRight: 14 }}>{opt.emoji}</Text>
          <View style={{ flex: 1 }}>
            <Text style={{ color: C.text, fontSize: 14, fontWeight: '600' }}>{opt.label}</Text>
            <Text style={{ color: C.textDim, fontSize: 12, marginTop: 2 }}>{opt.desc}</Text>
          </View>
        </View>
      ))}
      <TouchableOpacity style={{ marginTop: 16, padding: 14, borderRadius: 14, borderWidth: 1, borderColor: 'rgba(239,68,68,0.3)', backgroundColor: 'rgba(239,68,68,0.08)', alignItems: 'center' }}
        onPress={onLogout}>
        <Text style={{ color: C.red, fontSize: 15, fontWeight: '700' }}>Cerrar sesión</Text>
      </TouchableOpacity>
    </ScrollView>
  );
}


// ─── Sidebar (220px, fondo #0d1b2e) ──────────────────────────────────────────
const NAV_ITEMS = [
  { key: 'chats',    icon: 'chat',     label: 'Chats',          badge: 0 },
  { key: 'calls',    icon: 'phone',    label: 'Llamadas',        badge: 0 },
  { key: 'wallet',   icon: 'wallet',   label: 'EGPay',           badge: 0 },
  { key: 'services', icon: 'services', label: 'Servicios',       badge: 0 },
  { key: 'fun',      icon: 'fun',      label: 'Entretenimiento', badge: 0 },
  { key: 'settings', icon: 'settings', label: 'Ajustes',         badge: 0 },
  { key: 'help',     icon: 'help',     label: 'Ayuda',           badge: 0 },
];

function Sidebar({ section, setSection, user, balance, unreadTotal }: {
  section: string;
  setSection: (s: any) => void;
  user: any;
  balance: string;
  unreadTotal: number;
}) {
  if (Platform.OS === 'web') {
    return (
      // @ts-ignore
      <div style={{ width: 220, flexShrink: 0, background: '#0d1b2e', borderRight: `1px solid rgba(255,255,255,0.07)`, display: 'flex', flexDirection: 'column', fontFamily: FONT }}>
        {/* Logo */}
        {/* @ts-ignore */}
        <div style={{ display: 'flex', alignItems: 'center', gap: 10, padding: '20px 18px 16px', borderBottom: 'rgba(255,255,255,0.07) 1px solid' }}>
          <LogoImg size={36} />
          {/* @ts-ignore */}
          <div style={{ fontSize: 20, fontWeight: 800, letterSpacing: -0.3, background: 'linear-gradient(135deg,#00c8a0,#3b82f6)', WebkitBackgroundClip: 'text', WebkitTextFillColor: 'transparent', backgroundClip: 'text' }}>
            EGChat
          </div>
        </div>
        {/* Nav */}
        {/* @ts-ignore */}
        <div style={{ flex: 1, padding: '10px 8px', display: 'flex', flexDirection: 'column', gap: 2 }}>
          {NAV_ITEMS.map(item => {
            const active = section === item.key;
            const showBadge = item.key === 'chats' && unreadTotal > 0;
            return (
              // @ts-ignore
              <div key={item.key} onClick={() => setSection(item.key)} style={{
                display: 'flex', alignItems: 'center', gap: 11,
                padding: '11px 13px', borderRadius: 10, cursor: 'pointer',
                transition: 'all 0.15s',
                background: active ? 'rgba(0,200,160,0.18)' : 'transparent',
                borderLeft: active ? '3px solid #00c8a0' : '3px solid transparent',
                color: active ? '#f1f5f9' : 'rgba(241,245,249,0.55)',
                fontSize: 14, fontWeight: active ? 700 : 500,
              }}
              onMouseEnter={(e: any) => { if (!active) e.currentTarget.style.background = 'rgba(255,255,255,0.05)'; }}
              onMouseLeave={(e: any) => { if (!active) e.currentTarget.style.background = 'transparent'; }}>
                <SvgIcon d={ICON_PATHS[item.icon] || ICON_PATHS.chat} size={19}
                  color={active ? '#00c8a0' : 'rgba(241,245,249,0.5)'} />
                {/* @ts-ignore */}
                <span style={{ flex: 1 }}>{item.label}</span>
                {showBadge && (
                  // @ts-ignore
                  <div style={{ background: '#ef4444', borderRadius: 10, minWidth: 20, height: 20, display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 11, fontWeight: 700, color: '#fff', padding: '0 5px' }}>
                    {unreadTotal > 99 ? '99+' : unreadTotal}
                  </div>
                )}
              </div>
            );
          })}
        </div>
        {/* Bottom: balance + user */}
        {/* @ts-ignore */}
        <div style={{ padding: '12px 12px 18px', borderTop: 'rgba(255,255,255,0.07) 1px solid', display: 'flex', flexDirection: 'column', gap: 8 }}>
          {/* Balance pill */}
          {/* @ts-ignore */}
          <div style={{ display: 'flex', alignItems: 'center', gap: 8, padding: '8px 12px', borderRadius: 999, background: 'rgba(0,200,160,0.1)', border: '1px solid rgba(0,200,160,0.25)' }}>
            <SvgIcon d={ICON_PATHS.wallet} size={14} color="#00c8a0" />
            {/* @ts-ignore */}
            <div style={{ color: 'rgba(241,245,249,0.6)', fontSize: 11, flex: 1 }}>Saldo</div>
            {/* @ts-ignore */}
            <div style={{ color: '#00c8a0', fontSize: 12, fontWeight: 700 }}>{balance}</div>
          </div>
          {/* User row */}
          {/* @ts-ignore */}
          <div style={{ display: 'flex', alignItems: 'center', gap: 9, padding: '0 4px' }}>
            <Avatar url={user?.avatar_url} name={user?.full_name} size={30} />
            {/* @ts-ignore */}
            <div style={{ flex: 1, minWidth: 0 }}>
              {/* @ts-ignore */}
              <div style={{ color: '#f1f5f9', fontSize: 12, fontWeight: 600, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{user?.full_name || 'Usuario'}</div>
              {/* @ts-ignore */}
              <div style={{ display: 'flex', alignItems: 'center', gap: 4, marginTop: 2 }}>
                {/* @ts-ignore */}
                <div style={{ width: 6, height: 6, borderRadius: '50%', background: '#22c55e', flexShrink: 0 }} />
                {/* @ts-ignore */}
                <div style={{ color: 'rgba(241,245,249,0.45)', fontSize: 11 }}>En línea</div>
              </div>
            </div>
          </div>
        </div>
      </div>
    );
  }

  // Native fallback
  return (
    <View style={{ width: 220, backgroundColor: '#0d1b2e', borderRightWidth: 1, borderRightColor: 'rgba(255,255,255,0.07)', flexDirection: 'column' }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', padding: 18, paddingBottom: 14, borderBottomWidth: 1, borderBottomColor: 'rgba(255,255,255,0.07)', gap: 10 }}>
        <LogoImg size={32} spin={false} />
        <Text style={{ color: C.text, fontSize: 18, fontWeight: '800' }}>EGChat</Text>
      </View>
      <View style={{ flex: 1, padding: 10 }}>
        {NAV_ITEMS.map(item => (
          <TouchableOpacity key={item.key}
            style={{ flexDirection: 'row', alignItems: 'center', paddingHorizontal: 13, paddingVertical: 11, borderRadius: 10, marginBottom: 2, gap: 11, backgroundColor: section === item.key ? 'rgba(0,200,160,0.18)' : 'transparent', borderLeftWidth: 3, borderLeftColor: section === item.key ? '#00c8a0' : 'transparent' }}
            onPress={() => setSection(item.key)}>
            <Icon name={item.icon} size={19} color={section === item.key ? '#00c8a0' : 'rgba(241,245,249,0.5)'} />
            <Text style={{ color: section === item.key ? '#f1f5f9' : 'rgba(241,245,249,0.55)', fontSize: 14, fontWeight: section === item.key ? '700' : '500' }}>{item.label}</Text>
          </TouchableOpacity>
        ))}
      </View>
      <View style={{ padding: 12, paddingBottom: 18, borderTopWidth: 1, borderTopColor: 'rgba(255,255,255,0.07)', gap: 8 }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', padding: 10, borderRadius: 999, backgroundColor: 'rgba(0,200,160,0.1)', borderWidth: 1, borderColor: 'rgba(0,200,160,0.25)' }}>
          <Text style={{ color: 'rgba(241,245,249,0.6)', fontSize: 11 }}>Saldo</Text>
          <Text style={{ color: '#00c8a0', fontSize: 12, fontWeight: '700' }}>{balance}</Text>
        </View>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 9 }}>
          <Avatar url={user?.avatar_url} name={user?.full_name} size={30} />
          <Text style={{ color: C.text, fontSize: 12, fontWeight: '600', flex: 1 }} numberOfLines={1}>{user?.full_name || 'Usuario'}</Text>
        </View>
      </View>
    </View>
  );
}


// ─── Calls Section (placeholder) ─────────────────────────────────────────────
function CallsSection() {
  if (Platform.OS === 'web') {
    return (
      // @ts-ignore
      <div style={{ flex: 1, overflowY: 'auto', padding: '28px 32px', background: C.main, fontFamily: FONT }}>
        {/* @ts-ignore */}
        <div style={{ color: '#f1f5f9', fontSize: 22, fontWeight: 800, marginBottom: 4 }}>Llamadas</div>
        {/* @ts-ignore */}
        <div style={{ color: C.textDim, fontSize: 14, marginBottom: 28 }}>Historial de llamadas recientes</div>
        {/* @ts-ignore */}
        <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', marginTop: 48, gap: 12 }}>
          <SvgIcon d={ICON_PATHS.phone} size={48} color={C.textFaint} />
          {/* @ts-ignore */}
          <div style={{ color: C.textDim, fontSize: 16, fontFamily: FONT }}>Historial de llamadas disponible en la app</div>
        </div>
      </div>
    );
  }
  return (
    <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center' }}>
      <Text style={{ color: C.textDim, fontSize: 15 }}>Llamadas</Text>
    </View>
  );
}

// ─── Fun / Entertainment placeholder ─────────────────────────────────────────
function FunSection() {
  if (Platform.OS === 'web') {
    return (
      // @ts-ignore
      <div style={{ flex: 1, overflowY: 'auto', padding: '28px 32px', background: C.main, fontFamily: FONT }}>
        {/* @ts-ignore */}
        <div style={{ color: '#f1f5f9', fontSize: 22, fontWeight: 800, marginBottom: 4 }}>Entretenimiento</div>
        {/* @ts-ignore */}
        <div style={{ color: C.textDim, fontSize: 14, marginBottom: 28 }}>Música, noticias, juegos y más</div>
        {/* @ts-ignore */}
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(150px,1fr))', gap: 16 }}>
          {[{ emoji: '🎵', name: 'Música' }, { emoji: '📰', name: 'Noticias' }, { emoji: '🎮', name: 'Juegos' }, { emoji: '📺', name: 'TV' }, { emoji: '🎬', name: 'Películas' }, { emoji: '🎤', name: 'Podcasts' }].map(it => (
            // @ts-ignore
            <div key={it.name} style={{ background: 'rgba(255,255,255,0.04)', border: '1px solid rgba(255,255,255,0.08)', borderRadius: 18, padding: '24px 12px', display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 12, cursor: 'pointer', transition: 'all 0.2s' }}
              onMouseEnter={(e: any) => { e.currentTarget.style.transform = 'translateY(-3px)'; }}
              onMouseLeave={(e: any) => { e.currentTarget.style.transform = ''; }}>
              {/* @ts-ignore */}
              <div style={{ fontSize: 36 }}>{it.emoji}</div>
              {/* @ts-ignore */}
              <div style={{ color: '#f1f5f9', fontSize: 14, fontWeight: 600 }}>{it.name}</div>
            </div>
          ))}
        </div>
      </div>
    );
  }
  return (
    <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center' }}>
      <Text style={{ color: C.textDim, fontSize: 15 }}>Entretenimiento</Text>
    </View>
  );
}

// ─── Help Section placeholder ─────────────────────────────────────────────────
function HelpSection() {
  if (Platform.OS === 'web') {
    return (
      // @ts-ignore
      <div style={{ flex: 1, overflowY: 'auto', padding: '28px 32px', background: C.main, fontFamily: FONT }}>
        {/* @ts-ignore */}
        <div style={{ color: '#f1f5f9', fontSize: 22, fontWeight: 800, marginBottom: 4 }}>Ayuda</div>
        {/* @ts-ignore */}
        <div style={{ color: C.textDim, fontSize: 14, marginBottom: 28 }}>Centro de soporte de EGChat</div>
        {/* @ts-ignore */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
          {[{ emoji: '📖', title: 'Guía de usuario', desc: 'Aprende a usar EGChat' }, { emoji: '💬', title: 'Chat de soporte', desc: 'Habla con un agente' }, { emoji: 'ℹ️', title: 'Acerca de EGChat', desc: `v2.5.2 · Región CEMAC` }].map((it, i) => (
            // @ts-ignore
            <div key={i} style={{ display: 'flex', alignItems: 'center', padding: '16px 20px', background: 'rgba(255,255,255,0.04)', borderRadius: 14, border: '1px solid rgba(255,255,255,0.08)', cursor: 'pointer', gap: 14, transition: 'background 0.15s' }}
              onMouseEnter={(e: any) => e.currentTarget.style.background = 'rgba(255,255,255,0.07)'}
              onMouseLeave={(e: any) => e.currentTarget.style.background = 'rgba(255,255,255,0.04)'}>
              {/* @ts-ignore */}
              <div style={{ fontSize: 24 }}>{it.emoji}</div>
              {/* @ts-ignore */}
              <div style={{ flex: 1 }}>
                {/* @ts-ignore */}
                <div style={{ color: '#f1f5f9', fontSize: 14, fontWeight: 600 }}>{it.title}</div>
                {/* @ts-ignore */}
                <div style={{ color: C.textDim, fontSize: 12, marginTop: 2 }}>{it.desc}</div>
              </div>
              {/* @ts-ignore */}
              <div style={{ color: 'rgba(241,245,249,0.3)', fontSize: 18 }}>›</div>
            </div>
          ))}
        </div>
      </div>
    );
  }
  return (
    <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center' }}>
      <Text style={{ color: C.textDim, fontSize: 15 }}>Ayuda</Text>
    </View>
  );
}


// ─── App Shell (authenticated) ───────────────────────────────────────────────
function AppShell({ user: initialUser }: { user: any }) {
  const [section, setSection] = useState<string>('chats');
  const [user, setUser] = useState(initialUser);
  const [balance, setBalance] = useState<string>('—');
  const [unreadTotal, setUnreadTotal] = useState(0);

  useEffect(() => {
    const loadUser = async () => {
      try {
        const me = await authAPI.me();
        if (me) setUser(me);
      } catch {}
    };
    loadUser();
  }, []);

  useEffect(() => {
    const loadBalance = async () => {
      try {
        const b = await walletAPI.getBalance();
        setBalance(
          new Intl.NumberFormat('es-GQ', { maximumFractionDigits: 0 }).format(b.balance) +
          ' ' + (b.currency || 'XAF')
        );
      } catch {}
    };
    loadBalance();
    const iv = setInterval(loadBalance, 30000);
    return () => clearInterval(iv);
  }, []);

  useEffect(() => {
    const loadUnread = async () => {
      try {
        const list = await chatAPI.getChats();
        const arr = Array.isArray(list) ? list : [];
        const total = arr.reduce((s: number, c: any) => s + (c.unread_count || 0), 0);
        setUnreadTotal(total);
      } catch {}
    };
    loadUnread();
    const iv = setInterval(loadUnread, 15000);
    return () => clearInterval(iv);
  }, []);

  const handleLogout = async () => {
    try { await authAPI.logout(); } catch {}
    if (Platform.OS === 'web') {
      try { localStorage.removeItem('egchat_token'); } catch {}
      (window as any).location.reload();
    }
  };

  const renderSection = () => {
    switch (section) {
      case 'chats':    return <ChatsSection userId={user?.id || ''} />;
      case 'calls':    return <CallsSection />;
      case 'wallet':   return <WalletSection />;
      case 'services': return <ServicesSection />;
      case 'fun':      return <FunSection />;
      case 'settings': return <SettingsSection user={user} onLogout={handleLogout} />;
      case 'help':     return <HelpSection />;
      // Legacy keys still supported
      case 'lia':      return <LiaSection />;
      case 'djangue':  return <DjangueSection />;
      case 'miniapps': return <MiniAppsSection />;
      default:         return <ChatsSection userId={user?.id || ''} />;
    }
  };

  return (
    <View style={{ flex: 1, flexDirection: 'row', backgroundColor: C.bg, minHeight: 600 }}>
      <WebStyle css={GLOBAL_CSS} />
      <Sidebar section={section} setSection={setSection} user={user} balance={balance} unreadTotal={unreadTotal} />
      {Platform.OS === 'web' ? (
        // @ts-ignore
        <div style={{ flex: 1, display: 'flex', flexDirection: 'column', minWidth: 0, overflow: 'hidden' }}>
          {renderSection()}
        </div>
      ) : (
        <View style={{ flex: 1, overflow: 'hidden' }}>
          {renderSection()}
        </View>
      )}
    </View>
  );
}

// ─── Root ─────────────────────────────────────────────────────────────────────
export default function WebApp() {
  const router = useRouter();
  const [checking, setChecking] = useState(true);
  const [user, setUser] = useState<any>(null);

  useEffect(() => {
    if (Platform.OS !== 'web') return;
    const check = () => {
      if (window.innerWidth <= 768) {
        router.replace('/welcome' as any);
      }
    };
    check();
    window.addEventListener('resize', check);
    return () => window.removeEventListener('resize', check);
  }, []);

  useEffect(() => {
    const checkAuth = async () => {
      try {
        const token = await getToken();
        if (token) {
          const me = await authAPI.me();
          if (me?.id) { setUser(me); setChecking(false); return; }
        }
      } catch {}
      setChecking(false);
    };
    checkAuth();
  }, []);

  if (checking) {
    return (
      <View style={{ flex: 1, backgroundColor: C.bg, alignItems: 'center', justifyContent: 'center' }}>
        <ActivityIndicator color={C.accent} size="large" />
        <Text style={{ color: C.textDim, fontSize: 15, marginTop: 16 }}>Cargando EGChat…</Text>
      </View>
    );
  }

  if (!user) {
    return <LoginScreen onLogin={setUser} />;
  }

  return <AppShell user={user} />;
}

