/**
 * EGChat Web — rediseño escritorio moderno y profesional
 * Solo se renderiza en Platform.OS === 'web'
 * Lógica de negocio intacta: login (QR + contraseña), chats con polling,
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
// QRCode — importación estática para que Expo web lo empaquete correctamente
import QRCodeLib from 'qrcode';
import { maxDigitos, nacionalLimpia, nacionalValida } from '../src/utils/phonePlan';

// ─── Paleta (suave y moderna) ────────────────────────────────────────────────
const C = {
  bg: '#0F1629',
  bgSidebar: '#0D1526',
  bgPanel: '#161E35',
  bgCard: '#1C2640',
  bgHover: '#232E4A',
  bgActive: '#1A3A5C',
  accent: '#00D4AA',
  accentBlue: '#3B82F6',
  accentPurple: '#8B5CF6',
  accentGold: '#F59E0B',
  green: '#22C55E',
  red: '#F87171',
  border: 'rgba(255,255,255,0.06)',
  borderAccent: 'rgba(0,212,170,0.3)',
  text: '#F0F4FF',
  textDim: 'rgba(240,244,255,0.55)',
  textFaint: 'rgba(240,244,255,0.3)',
};
const GRAD = {
  teal: 'linear-gradient(135deg,#00D4AA,#0099C8)',
  blue: 'linear-gradient(135deg,#3B82F6,#1D4ED8)',
  purple: 'linear-gradient(135deg,#8B5CF6,#6D28D9)',
  gold: 'linear-gradient(135deg,#F59E0B,#D97706)',
  name: 'linear-gradient(135deg,#00D4AA,#3B82F6)',
};
const FONT = "system-ui, -apple-system, 'Segoe UI', Roboto, sans-serif";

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

const QR_API = 'https://egchat-api-xlxj.onrender.com';
const APP_VERSION = '2.5.2';

// ─── Iconos SVG inline (web) con fallback emoji (nativo) ─────────────────────
const ICON_PATHS: Record<string, string> = {
  chat: 'M20 2H4c-1.1 0-2 .9-2 2v18l4-4h14c1.1 0 2-.9 2-2V4c0-1.1-.9-2-2-2z',
  wallet: 'M21 18v1c0 1.1-.9 2-2 2H5c-1.11 0-2-.9-2-2V5c0-1.1.89-2 2-2h14c1.1 0 2 .9 2 2v1h-9c-1.11 0-2 .9-2 2v8c0 1.1.89 2 2 2h9zm-9-2h10V8H12v8zm4-2.5c-.83 0-1.5-.67-1.5-1.5s.67-1.5 1.5-1.5 1.5.67 1.5 1.5-.67 1.5-1.5 1.5z',
  lia: 'M12 2C6.48 2 2 6.48 2 12s4.48 10 10 10 10-4.48 10-10S17.52 2 12 2zm-2 15l-5-5 1.41-1.41L10 14.17l7.59-7.59L19 8l-9 9z',
  services: 'M4 8h4V4H4v4zm6 12h4v-4h-4v4zm-6 0h4v-4H4v4zm0-6h4v-4H4v4zm6 0h4v-4h-4v4zm6-10v4h4V4h-4zm-6 4h4V4h-4v4zm6 6h4v-4h-4v4zm0 6h4v-4h-4v4z',
  settings: 'M19.14 12.94c.04-.3.06-.61.06-.94 0-.32-.02-.64-.07-.94l2.03-1.58c.18-.14.23-.41.12-.61l-1.92-3.32c-.12-.22-.37-.29-.59-.22l-2.39.96c-.5-.38-1.03-.7-1.62-.94l-.36-2.54c-.04-.24-.24-.41-.48-.41h-3.84c-.24 0-.43.17-.47.41l-.36 2.54c-.59.24-1.13.57-1.62.94l-2.39-.96c-.22-.08-.47 0-.59.22L2.74 8.87c-.12.21-.08.47.12.61l2.03 1.58c-.05.3-.09.63-.09.94s.02.64.07.94l-2.03 1.58c-.18.14-.23.41-.12.61l1.92 3.32c.12.22.37.29.59.22l2.39-.96c.5.38 1.03.7 1.62.94l.36 2.54c.04.24.24.41.48.41h3.84c.24 0 .44-.17.47-.41l.36-2.54c.59-.24 1.13-.57 1.62-.94l2.39.96c.22.08.47 0 .59-.22l1.92-3.32c.12-.22.07-.47-.12-.61l-2.01-1.58zM12 15.6c-1.98 0-3.6-1.62-3.6-3.6s1.62-3.6 3.6-3.6 3.6 1.62 3.6 3.6-1.62 3.6-3.6 3.6z',
  search: 'M15.5 14h-.79l-.28-.27C15.41 12.59 16 11.11 16 9.5 16 5.91 13.09 3 9.5 3S3 5.91 3 9.5 5.91 16 9.5 16c1.61 0 3.09-.59 4.23-1.57l.27.28v.79l5 4.99L20.49 19l-4.99-5zm-6 0C7.01 14 5 11.99 5 9.5S7.01 5 9.5 5 14 7.01 14 9.5 11.99 14 9.5 14z',
  send: 'M2.01 21L23 12 2.01 3 2 10l15 2-15 2z',
  qr: 'M3 3h6v6H3V3zm2 2v2h2V5H5zm8-2h6v6h-6V3zm2 2v2h2V5h-2zM3 11h6v2H3v-2zm0 4h2v2H3v-2zm4 0h4v6H7v-6zm4-4h2v2h-2v-2zm2 2h6v2h-6v-2zm0 4h2v4h-2v-4zm4-6h2v6h-2V9zm2 6h2v2h-2v-2zM3 19h4v2H3v-2z',
  lock: 'M18 8h-1V6c0-2.76-2.24-5-5-5S7 3.24 7 6v2H6c-1.1 0-2 .9-2 2v10c0 1.1.9 2 2 2h12c1.1 0 2-.9 2-2V10c0-1.1-.9-2-2-2zm-6 9c-1.1 0-2-.9-2-2s.9-2 2-2 2 .9 2 2-.9 2-2 2zm3.1-9H8.9V6c0-1.71 1.39-3.1 3.1-3.1s3.1 1.39 3.1 3.1v2z',
  user: 'M12 12c2.21 0 4-1.79 4-4s-1.79-4-4-4-4 1.79-4 4 1.79 4 4 4zm0 2c-2.67 0-8 1.34-8 4v2h16v-2c0-2.66-5.33-4-8-4z',
  people: 'M16 11c1.66 0 3-1.34 3-3s-1.34-3-3-3-3 1.34-3 3 1.34 3 3 3zm-8 0c1.66 0 3-1.34 3-3S9.66 5 8 5 5 6.34 5 8s1.34 3 3 3zm0 2c-2.33 0-7 1.17-7 3.5V19h14v-2.5c0-2.33-4.67-3.5-7-3.5zm8 0c-.29 0-.62.02-.97.05 1.16.84 1.97 1.97 1.97 3.45V19h6v-2.5c0-2.33-4.67-3.5-7-3.5z',
  bell: 'M12 22c1.1 0 2-.9 2-2h-4c0 1.1.9 2 2 2zm6-6v-5c0-3.07-1.63-5.64-4.5-6.32V4c0-.83-.67-1.5-1.5-1.5s-1.5.67-1.5 1.5v.68C7.64 5.36 6 7.92 6 11v5l-2 2v1h16v-1l-2-2z',
  shield: 'M12 1L3 5v6c0 5.55 3.84 10.74 9 12 5.16-1.26 9-6.45 9-12V5l-9-4zm0 10.99h7c-.53 4.12-3.28 7.79-7 8.94V12H5V6.3l7-3.11v8.8z',
  logout: 'M17 7l-1.41 1.41L18.17 11H8v2h10.17l-2.58 2.59L17 17l5-5zM4 5h8V3H4c-1.1 0-2 .9-2 2v14c0 1.1.9 2 2 2h8v-2H4V5z',
  refresh: 'M17.65 6.35A7.958 7.958 0 0012 4c-4.42 0-7.99 3.58-7.99 8s3.57 8 7.99 8c3.73 0 6.84-2.55 7.73-6h-2.08A5.99 5.99 0 0112 18c-3.31 0-6-2.69-6-6s2.69-6 6-6c1.66 0 3.14.69 4.22 1.78L13 11h7V4l-2.35 2.35z',
  check: 'M9 16.17L4.83 12l-1.42 1.41L9 19 21 7l-1.41-1.41z',
  chevron: 'M8.59 16.59L13.17 12 8.59 7.41 10 6l6 6-6 6z',
  exchange: 'M7 7h10l-2-2 1.4-1.4L20.8 7 16.4 11.4 15 10l2-2H7V7zm10 10H7l2 2-1.4 1.4L3.2 17l4.4-4.4L9 14l-2 2h10v1z',
  cardId: 'M3 4h18c1.1 0 2 .9 2 2v12c0 1.1-.9 2-2 2H3c-1.1 0-2-.9-2-2V6c0-1.1.9-2 2-2zm0 14h18V6H3v12zm2-9h6v5H5V9zm7 0h7v1h-7V9zm0 2h7v1h-7v-1zm0 2h5v1h-5v-1zm7-3.5c.83 0 1.5.67 1.5 1.5s-.67 1.5-1.5 1.5-1.5-.67-1.5-1.5.67-1.5 1.5-1.5z',
  news: 'M20 3H4c-1.1 0-2 .9-2 2v14c0 1.1.9 2 2 2h16c1.1 0 2-.9 2-2V5c0-1.1-.9-2-2-2zm0 16H4V7h16v12zM6 9h6v4H6V9zm7 0h7v1h-7V9zm0 2h7v1h-7v-1zm0 2h5v1h-5v-1z',
  car: 'M18.92 6.01C18.72 5.42 18.16 5 17.5 5h-11c-.66 0-1.21.42-1.42 1.01L3 12v8c0 .55.45 1 1 1h1c.55 0 1-.45 1-1v-1h12v1c0 .55.45 1 1 1h1c.55 0 1-.45 1-1v-8l-2.08-5.99zM6.5 16c-.83 0-1.5-.67-1.5-1.5S5.67 13 6.5 13s1.5.67 1.5 1.5S7.33 16 6.5 16zm11 0c-.83 0-1.5-.67-1.5-1.5s.67-1.5 1.5-1.5 1.5.67 1.5 1.5-.67 1.5-1.5 1.5zM5 11l1.5-4.5h11L19 11H5z',
  apps: 'M4 8h4V4H4v4zm6 12h4v-4h-4v4zm-6 0h4v-4H4v4zm0-6h4v-4H4v4zm6 0h4v-4h-4v4zm6-10v4h4V4h-4zm-6 4h4V4h-4v4zm6 6h4v-4h-4v4zm0 6h4v-4h-4v4z',
  arrowUp: 'M12 4l-8 8h5v8h6v-8h5l-8-8z',
  arrowDown: 'M12 20l8-8h-5V4H9v8H4l8 8z',
};

const ICON_EMOJI: Record<string, string> = {
  chat: '💬', wallet: '💳', lia: '🤖', services: '🧩', settings: '⚙️',
  search: '🔍', send: '➤', qr: '▣', lock: '🔒', user: '👤', people: '👥',
  bell: '🔔', shield: '🛡️', logout: '⎋', refresh: '🔄', check: '✓',
  chevron: '›', exchange: '⇄', cardId: '🪪', news: '📰', car: '🚕',
  apps: '▦', arrowUp: '↑', arrowDown: '↓',
};

function SvgIcon({ d, size = 24, color = '#fff', style }: { d: string; size?: number; color?: string; style?: any }) {
  if (Platform.OS !== 'web') return null;
  return (
    // @ts-ignore
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill={color}
      style={style}
      dangerouslySetInnerHTML={{ __html: `<path d="${d}"/>` }}
    />
  );
}

function Icon({ name, size = 20, color = C.accent }: { name: string; size?: number; color?: string }) {
  if (Platform.OS === 'web') {
    return <SvgIcon d={ICON_PATHS[name] || ICON_PATHS.chat} size={size} color={color} style={{ display: 'block', flexShrink: 0 }} />;
  }
  return (
    <Text style={{ fontSize: size * 0.9, width: size, textAlign: 'center', color }}>
      {ICON_EMOJI[name] || '•'}
    </Text>
  );
}

// ─── CSS global (web) ────────────────────────────────────────────────────────
function WebStyle({ css }: { css: string }) {
  if (Platform.OS !== 'web') return null;
  return (
    // @ts-ignore
    <style dangerouslySetInnerHTML={{ __html: css }} />
  );
}

const GLOBAL_CSS = `
  * { box-sizing: border-box; }
  @keyframes egchat-spin { from { transform: rotate(0deg); } to { transform: rotate(360deg); } }
  .egchat-logo-spin { animation: egchat-spin 9s linear infinite; }
  .egchat-logo-spin:hover { animation-duration: 1.6s; }
  .eg-glass {
    backdrop-filter: blur(10px);
    background: rgba(28,38,64,0.8);
    border: 1px solid rgba(255,255,255,0.06);
    box-shadow: 0 4px 24px rgba(0,0,0,0.3);
    border-radius: 16px;
    transition: all 0.2s ease;
  }
  .eg-card-hover:hover { transform: translateY(-3px); box-shadow: 0 8px 32px rgba(0,0,0,0.4); }
  .egchat-gradient-name {
    background: ${GRAD.name};
    -webkit-background-clip: text;
    background-clip: text;
    color: transparent;
    -webkit-text-fill-color: transparent;
  }
  select option { background: ${C.bgCard}; color: ${C.text}; }
  ::-webkit-scrollbar { width: 6px; height: 6px; }
  ::-webkit-scrollbar-track { background: transparent; }
  ::-webkit-scrollbar-thumb { background: rgba(0,212,170,0.35); border-radius: 3px; }
  ::-webkit-scrollbar-thumb:hover { background: rgba(0,212,170,0.55); }
  ::selection { background: rgba(0,212,170,0.3); }
`;

// ─── Errores en texto amigable ───────────────────────────────────────────────
function friendlyError(e: any, fallback: string): string {
  const raw = String(e?.message || e || '');
  if (/failed to fetch|network|networkerror|load failed/i.test(raw)) {
    return 'No se pudo conectar con el servidor. Revisa tu conexión.';
  }
  if (/invalid|credenciales|incorrectas|401/i.test(raw)) {
    return 'Credenciales incorrectas. Inténtalo de nuevo.';
  }
  return fallback;
}

// ─── Logo con giro y fallback ────────────────────────────────────────────────
function LogoImg({ size = 40, spin = true, radius = '50%' }: { size?: number; spin?: boolean; radius?: string }) {
  const [failed, setFailed] = useState(false);
  if (Platform.OS === 'web' && !failed) {
    return (
      // @ts-ignore
      <img
        src="/egchat-logo.png?v=3"
        onError={() => setFailed(true)}
        className={spin ? 'egchat-logo-spin' : undefined}
        style={{ width: size, height: size, borderRadius: radius, objectFit: 'cover', display: 'block', flexShrink: 0 }}
        alt="EGChat"
      />
    );
  }
  return (
    <View style={[styles.logoFallback, { width: size, height: size, borderRadius: size / 2 }]}>
      <Text style={{ fontSize: size * 0.45 }}>💬</Text>
    </View>
  );
}

// ─── Avatar de LIA con fallback ───────────────────────────────────────────────
function LiaAvatar({ size = 36 }: { size?: number }) {
  const [failed, setFailed] = useState(false);
  if (Platform.OS === 'web' && !failed) {
    return (
      // @ts-ignore
      <img
        src="/lia-avatar.jpg"
        onError={() => setFailed(true)}
        style={{ width: size, height: size, borderRadius: '50%', objectFit: 'cover', display: 'block', flexShrink: 0 }}
        alt="LIA"
      />
    );
  }
  return (
    <View style={[styles.liaFallbackBubble, { width: size, height: size, borderRadius: size / 2 }]}>
      <Text style={{ color: '#fff', fontSize: Math.max(10, size * 0.3), fontWeight: '800' }}>LIA</Text>
    </View>
  );
}

// ─── Avatar genérico ─────────────────────────────────────────────────────────
function Avatar({ url, name, size = 36 }: { url?: string | null; name?: string; size?: number }) {
  const initials = (name || '?').split(' ').map(w => w[0]).join('').slice(0, 2).toUpperCase();
  if (url) {
    return (
      <Image
        source={{ uri: url }}
        style={{ width: size, height: size, borderRadius: size / 2 }}
      />
    );
  }
  return (
    <View style={[styles.avatarPlaceholder, { width: size, height: size, borderRadius: size / 2 }]}>
      <Text style={{ color: C.text, fontSize: size * 0.38, fontWeight: '700' }}>{initials}</Text>
    </View>
  );
}

// ─── QR Login tab ─────────────────────────────────────────────────────────────
function QRTab({ onLogin }: { onLogin: (user: any, token: string) => void }) {
  const [qrToken, setQrToken] = useState<string | null>(null);
  const [qrDataUrl, setQrDataUrl] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  // @ts-ignore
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
      // Servidor dormido — token local igualmente válido para mostrar QR
      token = `egchat-web-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 9)}`;
    }
    setQrToken(token);
    // Generar QR como data URL usando qrcode npm
    if (Platform.OS === 'web') {
      try {
        const url = await QRCodeLib.toDataURL(`egchat://qr/${token}`, {
          width: 236, margin: 2,
          color: { dark: '#0F1629', light: '#FFFFFF' },
        });
        setQrDataUrl(url);
      } catch {
        setError('No se pudo generar el código. Inténtalo de nuevo.');
      }
    }
    setLoading(false);
  }, []);

  // Draw QR on canvas when token is ready
  useEffect(() => {
    if (!qrToken || Platform.OS !== 'web') return;
    const draw = async () => {
      try {
        // Intentar con qrcode npm (siempre disponible en el bundle)
        const QRCode = await import('qrcode');
        const canvas = canvasRef.current;
        if (canvas) {
          await QRCode.toCanvas(canvas, `egchat://qr/${qrToken}`, {
            width: 236, margin: 2,
            color: { dark: '#0F1629', light: '#FFFFFF' },
          });
        }
      } catch {
        // Fallback: window.QRCode si está disponible
        if (canvasRef.current && (window as any).QRCode) {
          (window as any).QRCode.toCanvas(
            canvasRef.current,
            `egchat://qr/${qrToken}`,
            { width: 236, margin: 2, color: { dark: '#0F1629', light: '#FFFFFF' } },
            () => {},
          );
        }
      }
    };
    draw();
  }, [qrToken]);

  // Poll for scan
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
    <View style={styles.qrContainer}>
      {Platform.OS === 'web' ? (
        // @ts-ignore
        <div className="eg-glass" style={{ padding: '18px', marginBottom: 20, borderRadius: 20 }}>
          {/* @ts-ignore */}
          <div style={{
            width: 260, height: 260, background: '#fff', borderRadius: 16,
            display: 'flex', alignItems: 'center', justifyContent: 'center',
            boxShadow: '0 8px 32px rgba(0,0,0,0.35)',
          }}>
            {loading && <ActivityIndicator color={C.accent} size="large" />}
            {!loading && qrDataUrl && (
              // @ts-ignore
              <img src={qrDataUrl} alt="QR EGChat" style={{ width: 236, height: 236, borderRadius: 12, display: 'block' }} />
            )}
            {!loading && !qrDataUrl && (
              <View style={styles.qrPlaceholder}>
                <Icon name="qr" size={72} color={C.textFaint} />
              </View>
            )}
          </div>
        </div>
      ) : (
        <View style={styles.qrBox}>
          {loading && <ActivityIndicator color={C.accent} size="large" />}
          {!loading && !qrToken && (
            <View style={styles.qrPlaceholder}>
              <Icon name="qr" size={72} color={C.textFaint} />
            </View>
          )}
        </View>
      )}
      {error ? <Text style={styles.errorText}>{error}</Text> : null}
      <View style={styles.qrSteps}>
        <Text style={styles.qrStep}>1. Abre EGChat en tu móvil</Text>
        <Text style={styles.qrStep}>2. Ve a Ajustes → Dispositivos vinculados</Text>
        <Text style={styles.qrStep}>3. Escanea este código QR</Text>
      </View>
      <TouchableOpacity style={styles.qrRefreshBtn} onPress={generateQR}>
        <Icon name="refresh" size={16} color={C.accent} />
        <Text style={styles.qrRefreshText}>Generar nuevo código</Text>
      </TouchableOpacity>
    </View>
  );
}

// ─── Password Login tab ──────────────────────────────────────────────────────
function PasswordTab({ onLogin }: { onLogin: (user: any, token: string) => void }) {
  const [prefix, setPrefix] = useState('+240');
  const [phone, setPhone] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const max = maxDigitos(prefix);

  const handleLogin = async () => {
    const limpia = nacionalLimpia(prefix, phone);
    if (!nacionalValida(prefix, limpia)) {
      setError('Número de teléfono inválido');
      return;
    }
    if (password.length < 4) {
      setError('Contraseña demasiado corta');
      return;
    }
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
      setError(friendlyError(e, 'No se pudo iniciar sesión. Inténtalo de nuevo.'));
    } finally {
      setLoading(false);
    }
  };

  return (
    <View style={styles.pwForm}>
      <Text style={styles.inputLabel}>País</Text>
      {Platform.OS === 'web' ? (
        // @ts-ignore
        <select
          value={prefix}
          onChange={(e: any) => { setPrefix(e.target.value); setPhone(''); }}
          style={{
            width: '100%',
            padding: '10px 14px',
            background: C.bgCard,
            border: `1px solid ${C.border}`,
            borderRadius: 10,
            color: C.text,
            fontSize: 14,
            fontFamily: FONT,
            marginBottom: 14,
            cursor: 'pointer',
            outline: 'none',
            transition: 'all 0.2s ease',
          }}
        >
          {PREFIXES.map(p => (
            // @ts-ignore
            <option key={p.code} value={p.code}>
              {p.flag} {p.name} ({p.code})
            </option>
          ))}
        </select>
      ) : null}

      <Text style={styles.inputLabel}>Teléfono</Text>
      <View style={styles.phoneRow}>
        <View style={styles.prefixBadge}>
          <Text style={styles.prefixText}>{prefix}</Text>
        </View>
        <TextInput
          style={[styles.input, styles.phoneInput]}
          placeholder="000 000 000"
          placeholderTextColor={C.textFaint}
          keyboardType="phone-pad"
          value={phone}
          onChangeText={v => {
            const d = v.replace(/\D/g, '').slice(0, max);
            setPhone(d);
          }}
          maxLength={max}
        />
      </View>

      <Text style={styles.inputLabel}>Contraseña</Text>
      <TextInput
        style={styles.input}
        placeholder="••••••••"
        placeholderTextColor={C.textFaint}
        secureTextEntry
        value={password}
        onChangeText={setPassword}
        // @ts-ignore
        onSubmitEditing={handleLogin}
      />

      {error ? <Text style={styles.errorText}>{error}</Text> : null}

      {Platform.OS === 'web' ? (
        // @ts-ignore
        <button
          onClick={loading ? undefined : handleLogin}
          disabled={loading}
          style={{
            width: '100%',
            padding: '13px 0',
            border: 'none',
            borderRadius: 12,
            background: loading ? C.bgHover : GRAD.teal,
            color: '#04121B',
            fontSize: 15,
            fontWeight: '700',
            fontFamily: FONT,
            cursor: loading ? 'default' : 'pointer',
            letterSpacing: 0.3,
            boxShadow: loading ? 'none' : '0 6px 20px rgba(0,212,170,0.28)',
            transition: 'all 0.2s ease',
            marginTop: 4,
          }}
          // @ts-ignore
          onMouseEnter={(e: any) => { if (!loading) { e.currentTarget.style.boxShadow = '0 8px 26px rgba(0,212,170,0.42)'; e.currentTarget.style.transform = 'translateY(-1px)'; } }}
          // @ts-ignore
          onMouseLeave={(e: any) => { e.currentTarget.style.boxShadow = '0 6px 20px rgba(0,212,170,0.28)'; e.currentTarget.style.transform = 'none'; }}
        >
          {loading ? 'Conectando…' : 'Entrar'}
        </button>
      ) : (
        <TouchableOpacity style={styles.loginBtn} onPress={handleLogin} disabled={loading}>
          <Text style={styles.loginBtnText}>Entrar</Text>
        </TouchableOpacity>
      )}
    </View>
  );
}

// ─── Login Screen ────────────────────────────────────────────────────────────
function LoginScreen({ onLogin }: { onLogin: (user: any) => void }) {
  const [tab, setTab] = useState<'pass' | 'qr'>('pass');

  const handleLogin = useCallback(async (user: any, token: string) => {
    if (token && Platform.OS === 'web') {
      try { localStorage.setItem('egchat_token', token); } catch {}
    }
    onLogin(user);
  }, [onLogin]);

  return (
    <View style={styles.loginBg}>
      {Platform.OS === 'web' && (
        // @ts-ignore
        <div style={{
          position: 'fixed', inset: 0,
          background: `radial-gradient(ellipse at 25% 15%, rgba(0,212,170,0.08) 0%, transparent 50%),
                       radial-gradient(ellipse at 75% 85%, rgba(59,130,246,0.08) 0%, transparent 50%),
                       radial-gradient(ellipse at 60% 40%, rgba(139,92,246,0.05) 0%, transparent 45%),
                       linear-gradient(160deg, ${C.bg} 0%, #0C1930 55%, #0A1B33 100%)`,
          zIndex: -1,
        }} />
      )}
      <WebStyle css={GLOBAL_CSS} />

      <View style={styles.loginCard}>
        <View style={styles.logoWrap}>
          <LogoImg size={76} />
        </View>

        {Platform.OS === 'web' ? (
          // @ts-ignore
          <div className="egchat-gradient-name" style={{ fontSize: 30, fontWeight: '800', fontFamily: FONT, letterSpacing: -0.5, marginBottom: 6 }}>
            EGChat
          </div>
        ) : (
          <Text style={styles.loginTitle}>EGChat</Text>
        )}
        <Text style={styles.loginSubtitle}>Tu plataforma de pagos y mensajes</Text>

        {/* Tabs */}
        <View style={styles.tabRow}>
          <TouchableOpacity
            style={[styles.tabBtn, tab === 'pass' && styles.tabBtnActive]}
            onPress={() => setTab('pass')}
          >
            <Icon name="lock" size={16} color={tab === 'pass' ? C.accent : C.textDim} />
            <Text style={[styles.tabBtnText, tab === 'pass' && styles.tabBtnTextActive]}>Contraseña</Text>
          </TouchableOpacity>
          <TouchableOpacity
            style={[styles.tabBtn, tab === 'qr' && styles.tabBtnActive]}
            onPress={() => setTab('qr')}
          >
            <Icon name="qr" size={16} color={tab === 'qr' ? C.accent : C.textDim} />
            <Text style={[styles.tabBtnText, tab === 'qr' && styles.tabBtnTextActive]}>Código QR</Text>
          </TouchableOpacity>
        </View>

        {tab === 'pass'
          ? <PasswordTab onLogin={handleLogin} />
          : <QRTab onLogin={handleLogin} />}

        <Text style={styles.loginFooter}>
          ¿No tienes cuenta? Descarga la app móvil
        </Text>
      </View>
    </View>
  );
}

// ─── Chat list item ──────────────────────────────────────────────────────────
function ChatListItem({ chat, active, onPress }: { chat: any; active: boolean; onPress: () => void }) {
  const name = chat.name || chat.other_user?.full_name || 'Chat';
  const avatar = chat.avatar_url || chat.other_user?.avatar_url;
  const lastMsg = chat.last_message?.text || '';
  const unread = chat.unread_count || 0;
  const time = chat.last_message?.created_at
    ? new Date(chat.last_message.created_at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
    : '';

  return (
    <TouchableOpacity
      style={[styles.chatItem, active && styles.chatItemActive]}
      onPress={onPress}
      activeOpacity={0.8}
    >
      <Avatar url={avatar} name={name} size={42} />
      <View style={styles.chatItemInfo}>
        <View style={styles.chatItemHeader}>
          <Text style={[styles.chatItemName, active && { color: '#fff' }]} numberOfLines={1}>{name}</Text>
          <Text style={styles.chatItemTime}>{time}</Text>
        </View>
        <View style={styles.chatItemFooter}>
          <Text style={styles.chatItemLast} numberOfLines={1}>{lastMsg}</Text>
          {unread > 0 && (
            <View style={styles.unreadBadge}>
              <Text style={styles.unreadText}>{unread > 99 ? '99+' : unread}</Text>
            </View>
          )}
        </View>
      </View>
    </TouchableOpacity>
  );
}

// ─── Message bubble ──────────────────────────────────────────────────────────
function MsgBubble({ msg, isMine }: { msg: any; isMine: boolean }) {
  const time = msg.created_at
    ? new Date(msg.created_at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
    : '';

  if (Platform.OS === 'web' && isMine) {
    return (
      // @ts-ignore
      <div style={{
        alignSelf: 'flex-end',
        maxWidth: '65%',
        margin: '3px 0',
        padding: '10px 14px',
        borderRadius: '16px 16px 4px 16px',
        background: GRAD.teal,
        color: '#04121B',
        fontFamily: FONT,
        boxShadow: '0 2px 12px rgba(0,212,170,0.2)',
      }}>
        {/* @ts-ignore */}
        <div style={{ fontSize: 14, lineHeight: '20px', whiteSpace: 'pre-wrap', fontWeight: '500' }}>
          {msg.text || msg.content || ''}
        </div>
        {/* @ts-ignore */}
        <div style={{ fontSize: 10, textAlign: 'right', marginTop: 3, opacity: 0.65 }}>{time}</div>
      </div>
    );
  }

  return (
    <View style={[styles.bubble, isMine ? styles.bubbleMine : styles.bubbleTheirs]}>
      <Text style={[styles.bubbleText, isMine && { color: '#04121B' }]}>{msg.text || msg.content || ''}</Text>
      <Text style={styles.bubbleTime}>{time}</Text>
    </View>
  );
}

// ─── Chat panel ───────────────────────────────────────────────────────────────
function ChatPanel({ chat, userId }: { chat: any; userId: string }) {
  const [messages, setMessages] = useState<any[]>([]);
  const [text, setText] = useState('');
  const [sending, setSending] = useState(false);
  const scrollRef = useRef<ScrollView>(null);

  const fetchMessages = useCallback(async () => {
    if (!chat?.id) return;
    try {
      const msgs = await chatAPI.getMessages(chat.id, 1, 50);
      setMessages(Array.isArray(msgs) ? msgs : []);
      setTimeout(() => scrollRef.current?.scrollToEnd({ animated: false }), 100);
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

  return (
    <View style={styles.chatPanel}>
      {/* Header */}
      <View style={styles.chatPanelHeader}>
        <Avatar url={chatAvatar} name={chatName} size={38} />
        <View style={{ marginLeft: 12, flex: 1 }}>
          <Text style={styles.chatPanelName}>{chatName}</Text>
          <View style={styles.statusRow}>
            <View style={styles.statusDot} />
            <Text style={styles.chatPanelSub}>
              {chat?.type === 'group' ? `${chat?.member_count || ''} miembros` : 'En línea'}
            </Text>
          </View>
        </View>
        <View style={styles.headerActions}>
          <View style={styles.headerActionBtn}>
            <Icon name="search" size={17} color={C.textDim} />
          </View>
          <View style={styles.headerActionBtn}>
            <Icon name="user" size={17} color={C.textDim} />
          </View>
        </View>
      </View>

      {/* Messages */}
      <ScrollView
        ref={scrollRef}
        style={styles.msgArea}
        contentContainerStyle={styles.msgAreaContent}
        showsVerticalScrollIndicator
      >
        {messages.map((m, i) => (
          <MsgBubble key={m.id || i} msg={m} isMine={m.sender_id === userId} />
        ))}
      </ScrollView>

      {/* Input */}
      <View style={styles.msgInputRow}>
        <TextInput
          style={styles.msgInput}
          placeholder="Escribe un mensaje…"
          placeholderTextColor={C.textFaint}
          value={text}
          onChangeText={setText}
          multiline
          // @ts-ignore
          onKeyPress={(e: any) => {
            if (Platform.OS === 'web' && e.nativeEvent?.key === 'Enter' && !e.nativeEvent?.shiftKey) {
              e.preventDefault?.();
              sendMsg();
            }
          }}
        />
        <TouchableOpacity
          style={[styles.sendBtn, (!text.trim() || sending) && { opacity: 0.4 }]}
          onPress={sendMsg}
          disabled={!text.trim() || sending}
        >
          <Icon name="send" size={16} color="#04121B" />
        </TouchableOpacity>
      </View>
    </View>
  );
}

// ─── Chats section ───────────────────────────────────────────────────────────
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

  return (
    <View style={styles.chatsLayout}>
      {/* Chat list */}
      <View style={styles.chatListCol}>
        <View style={styles.sectionHeader}>
          <Text style={styles.sectionTitle}>Mensajes</Text>
          <Text style={styles.sectionCount}>{visible.length}</Text>
        </View>
        <View style={styles.searchRow}>
          <Icon name="search" size={16} color={C.textFaint} />
          <TextInput
            style={styles.searchInput}
            placeholder="Buscar conversación"
            placeholderTextColor={C.textFaint}
            value={query}
            onChangeText={setQuery}
          />
        </View>
        <ScrollView style={{ flex: 1 }}>
          {visible.length === 0 && (
            <View style={styles.chatListEmpty}>
              <Icon name="chat" size={34} color={C.textFaint} />
              <Text style={styles.emptyText}>{q ? 'Sin resultados' : 'No hay chats aún'}</Text>
            </View>
          )}
          {visible.map(c => (
            <ChatListItem
              key={c.id}
              chat={c}
              active={active?.id === c.id}
              onPress={() => setActive(c)}
            />
          ))}
        </ScrollView>
      </View>

      {/* Chat window */}
      <View style={styles.chatWindowCol}>
        {active
          ? <ChatPanel chat={active} userId={userId} />
          : (
            <View style={styles.noChatSelected}>
              <View style={styles.noChatArt}>
                <LogoImg size={84} spin={false} radius="28px" />
              </View>
              <Text style={styles.noChatText}>Selecciona una conversación</Text>
              <Text style={styles.noChatSub}>o empieza una nueva desde tu móvil</Text>
            </View>
          )}
      </View>
    </View>
  );
}

// ─── Wallet section ──────────────────────────────────────────────────────────
function WalletSection() {
  const [balance, setBalance] = useState<number | null>(null);
  const [currency, setCurrency] = useState('XAF');
  const [txs, setTxs] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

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

  const walletBtn = (label: string, icon: string, grad: string, glow: string) => (
    Platform.OS === 'web' ? (
      // @ts-ignore
      <div
        className="eg-card-hover"
        style={{
          flex: 1,
          padding: '14px 0',
          borderRadius: 14,
          background: grad,
          color: '#fff',
          textAlign: 'center',
          fontSize: 15,
          fontWeight: '700',
          fontFamily: FONT,
          cursor: 'pointer',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          gap: 8,
          boxShadow: glow,
          transition: 'all 0.2s ease',
        }}
      >
        {/* @ts-ignore */}
        <span style={{ display: 'inline-flex', alignItems: 'center', gap: 8 }}>
          <SvgIcon d={ICON_PATHS[icon]} size={17} color="rgba(255,255,255,0.95)" />
          {label}
        </span>
      </div>
    ) : (
      <View style={styles.walletActionBtn}>
        <Text style={styles.walletActionText}>{label}</Text>
      </View>
    )
  );

  return (
    <ScrollView style={styles.sectionPad}>
      {/* Balance card */}
      {Platform.OS === 'web' ? (
        // @ts-ignore
        <div style={{
          background: GRAD.gold,
          borderRadius: 20,
          padding: '32px 28px',
          marginBottom: 24,
          boxShadow: '0 10px 36px rgba(245,158,11,0.28)',
          position: 'relative',
          overflow: 'hidden',
        }}>
          {/* @ts-ignore */}
          <div style={{
            position: 'absolute', right: -40, top: -40, width: 200, height: 200,
            background: 'rgba(255,255,255,0.08)', borderRadius: '50%',
          }} />
          {/* @ts-ignore */}
          <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 10 }}>
            <SvgIcon d={ICON_PATHS.wallet} size={20} color="rgba(255,255,255,0.9)" />
            {/* @ts-ignore */}
            <div style={{ color: 'rgba(255,255,255,0.85)', fontSize: 13, fontWeight: '600', fontFamily: FONT, letterSpacing: 0.5 }}>
              SALDO DISPONIBLE
            </div>
          </div>
          {/* @ts-ignore */}
          <div style={{ color: '#fff', fontSize: 44, fontWeight: '800', fontFamily: FONT, letterSpacing: -1.5 }}>
            {loading ? '—' : `${fmtAmount(balance ?? 0)} ${currency}`}
          </div>
          {/* @ts-ignore */}
          <div style={{ color: 'rgba(255,255,255,0.7)', fontSize: 12, marginTop: 8, fontFamily: FONT }}>
            Cartera EGChat · seguro y disponible al instante
          </div>
        </div>
      ) : (
        <View style={styles.balanceCardFallback}>
          <Text style={styles.balanceLabelFallback}>Saldo disponible</Text>
          <Text style={styles.balanceAmtFallback}>
            {loading ? '—' : `${fmtAmount(balance ?? 0)} ${currency}`}
          </Text>
        </View>
      )}

      {/* Action buttons */}
      <View style={styles.walletActions}>
        {walletBtn('Enviar', 'arrowUp', GRAD.teal, '0 6px 20px rgba(0,212,170,0.25)')}
        {walletBtn('Recargar', 'arrowDown', GRAD.blue, '0 6px 20px rgba(59,130,246,0.25)')}
      </View>

      {/* Transactions */}
      <Text style={styles.subsectionTitle}>Últimas transacciones</Text>
      {loading && <ActivityIndicator color={C.accent} style={{ marginTop: 20 }} />}
      {txs.map((tx, i) => {
        const isOut = tx.amount < 0 || tx.type === 'debit' || tx.direction === 'out';
        const amt = typeof tx.amount === 'number' ? tx.amount : 0;
        const date = tx.created_at ? new Date(tx.created_at).toLocaleDateString('es-GQ') : '';
        return (
          <View key={tx.id || i} style={styles.txRow}>
            <View style={[styles.txIcon, { backgroundColor: isOut ? 'rgba(248,113,113,0.12)' : 'rgba(0,212,170,0.12)' }]}>
              <Icon name={isOut ? 'arrowUp' : 'arrowDown'} size={18} color={isOut ? C.red : C.accent} />
            </View>
            <View style={styles.txInfo}>
              <Text style={styles.txConcept} numberOfLines={1}>
                {tx.description || tx.concept || (isOut ? 'Envío' : 'Recarga')}
              </Text>
              <Text style={styles.txDate}>{date}</Text>
            </View>
            <Text style={[styles.txAmount, { color: isOut ? C.red : C.accent }]}>
              {isOut ? '−' : '+'}{fmtAmount(Math.abs(amt))} {tx.currency || currency}
            </Text>
          </View>
        );
      })}
      {!loading && txs.length === 0 && (
        <View style={styles.chatListEmpty}>
          <Icon name="wallet" size={34} color={C.textFaint} />
          <Text style={styles.emptyText}>No hay transacciones</Text>
        </View>
      )}
    </ScrollView>
  );
}

// ─── LIA section ──────────────────────────────────────────────────────────────
function LiaSection() {
  const [messages, setMessages] = useState<{ role: 'user' | 'assistant'; content: string }[]>([]);
  const [input, setInput] = useState('');
  const [loading, setLoading] = useState(false);
  const scrollRef = useRef<ScrollView>(null);

  useEffect(() => {
    const loadHistory = async () => {
      try {
        const h = await liaAPI.history(20);
        if (h.messages && h.messages.length > 0) {
          setMessages(h.messages.map(m => ({ role: m.role, content: m.content })));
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
    setTimeout(() => scrollRef.current?.scrollToEnd({ animated: true }), 50);
    try {
      const res = await liaAPI.chat(userMsg, messages.slice(-10));
      setMessages(prev => [...prev, { role: 'assistant', content: res.reply }]);
      setTimeout(() => scrollRef.current?.scrollToEnd({ animated: true }), 50);
    } catch (e: any) {
      setMessages(prev => [...prev, { role: 'assistant', content: 'Lo siento, no pude responder ahora mismo. Inténtalo de nuevo en un momento.' }]);
    }
    setLoading(false);
  };

  const liaBubble = (content: string, key: any) => (
    Platform.OS === 'web' ? (
      // @ts-ignore
      <div key={key} style={{ display: 'flex', alignItems: 'flex-end', gap: 10, margin: '6px 0', maxWidth: '75%' }}>
        {/* @ts-ignore */}
        <div style={{ flexShrink: 0 }}>
          <LiaAvatar size={30} />
        </div>
        {/* @ts-ignore */}
        <div style={{
          background: GRAD.purple,
          color: '#fff',
          padding: '10px 14px',
          borderRadius: '16px 4px 16px 16px',
          fontSize: 14,
          lineHeight: '21px',
          fontFamily: FONT,
          whiteSpace: 'pre-wrap',
          boxShadow: '0 3px 16px rgba(139,92,246,0.25)',
        }}>
          {content}
        </div>
      </div>
    ) : (
      <View key={key} style={[styles.liaMsgWrap, styles.liaMsgAssistant]}>
        <Text style={styles.liaMsgText}>{content}</Text>
      </View>
    )
  );

  return (
    <View style={styles.liaLayout}>
      {/* LIA header */}
      {Platform.OS === 'web' ? (
        // @ts-ignore
        <div style={{
          display: 'flex',
          alignItems: 'center',
          padding: '16px 22px',
          background: GRAD.purple,
          boxShadow: '0 4px 24px rgba(139,92,246,0.25)',
        }}>
          {/* @ts-ignore */}
          <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
            <LiaAvatar size={44} />
            {/* @ts-ignore */}
            <div>
              {/* @ts-ignore */}
              <div style={{ color: '#fff', fontSize: 16, fontWeight: '800', fontFamily: FONT }}>LIA</div>
              {/* @ts-ignore */}
              <div style={{ color: 'rgba(255,255,255,0.8)', fontSize: 12, fontFamily: FONT, marginTop: 2 }}>
                Tu asistente inteligente de EGChat
              </div>
            </div>
          </div>
        </div>
      ) : (
        <View style={styles.liaBanner}>
          <View style={styles.liaAvatarFallback}>
            <Icon name="lia" size={24} color={C.accentPurple} />
          </View>
          <View>
            <Text style={styles.liaName}>LIA</Text>
            <Text style={styles.liaTag}>Asistente de EGChat</Text>
          </View>
        </View>
      )}

      <ScrollView ref={scrollRef} style={styles.liaMessages} contentContainerStyle={styles.liaMessagesContent}>
        {messages.length === 0 && (
          <View style={styles.liaWelcome}>
            <LiaAvatar size={64} />
            <Text style={styles.liaWelcomeTitle}>Hola, soy LIA</Text>
            <Text style={styles.liaWelcomeText}>Pregúntame lo que necesites: saldos, transferencias, contactos o ayuda con la app.</Text>
          </View>
        )}
        {messages.map((m, i) => (
          m.role === 'user'
            ? (
              <View key={i} style={[styles.liaMsgWrap, styles.liaMsgUser]}>
                <Text style={styles.liaMsgText}>{m.content}</Text>
              </View>
            )
            : liaBubble(m.content, i)
        ))}
        {loading && (
          <View style={[styles.liaMsgWrap, styles.liaMsgAssistant, { alignItems: 'center' }]}>
            <ActivityIndicator color={C.accentPurple} size="small" />
          </View>
        )}
      </ScrollView>

      <View style={styles.msgInputRow}>
        <TextInput
          style={styles.msgInput}
          placeholder="Pregunta a LIA…"
          placeholderTextColor={C.textFaint}
          value={input}
          onChangeText={setInput}
          // @ts-ignore
          onKeyPress={(e: any) => {
            if (Platform.OS === 'web' && e.nativeEvent?.key === 'Enter' && !e.nativeEvent?.shiftKey) {
              e.preventDefault?.();
              send();
            }
          }}
        />
        <TouchableOpacity
          style={[styles.sendBtn, styles.sendBtnPurple, (loading || !input.trim()) && { opacity: 0.4 }]}
          onPress={send}
          disabled={loading || !input.trim()}
        >
          <Icon name="send" size={16} color="#fff" />
        </TouchableOpacity>
      </View>
    </View>
  );
}

// ─── Services section ─────────────────────────────────────────────────────────
// ─── SERVICES ───────────────────────────────────────────────────────────────
const SERVICE_CATS = [
  { id: 'basicos', label: 'Básicos', emoji: '📱', services: [
    { id: 'recarga', emoji: '📱', name: 'Recargar Tel.', color: '#07C160' },
    { id: 'internet', emoji: '🌐', name: 'Internet', color: '#1485EE' },
    { id: 'tv', emoji: '📺', name: 'Canales TV', color: '#8B5CF6' },
  ]},
  { id: 'financieros', label: 'Financieros', emoji: '💰', services: [
    { id: 'bancos', emoji: '🏦', name: 'Bancos', color: '#1485EE' },
    { id: 'seguros', emoji: '🛡️', name: 'Seguros', color: '#2E9E6B' },
    { id: 'facturas', emoji: '🧾', name: 'Facturas', color: '#C47D2A' },
    { id: 'inversion', emoji: '📈', name: 'Inversión', color: '#6B5BD6' },
    { id: 'tarjetas', emoji: '💳', name: 'Tarjetas', color: '#C0392B' },
    { id: 'historial', emoji: '📋', name: 'Historial', color: '#5A7090' },
  ]},
  { id: 'publicos', label: 'Públicos', emoji: '🏛️', services: [
    { id: 'electricidad', emoji: '⚡', name: 'Electricidad', color: '#C47D2A' },
    { id: 'agua', emoji: '💧', name: 'Agua', color: '#1485EE' },
    { id: 'salud', emoji: '🏥', name: 'Salud', color: '#C0392B' },
    { id: 'educacion', emoji: '🎓', name: 'Educación', color: '#6B5BD6' },
    { id: 'correos', emoji: '📮', name: 'Correos', color: '#C47D2A' },
    { id: 'impuestos', emoji: '🏛️', name: 'Impuestos', color: '#C0392B' },
  ]},
  { id: 'diarios', label: 'Diarios', emoji: '🛒', services: [
    { id: 'mitaxi', emoji: '🚕', name: 'MiTaxi', color: '#F59E0B' },
    { id: 'supermercado', emoji: '🛒', name: 'Supermercado', color: '#2E9E6B' },
    { id: 'comida', emoji: '🍔', name: 'Comida', color: '#C0392B' },
    { id: 'restaurantes', emoji: '🍽️', name: 'Restaurantes', color: '#C47D2A' },
    { id: 'hotel', emoji: '🏨', name: 'Hotel', color: '#1485EE' },
    { id: 'vuelos', emoji: '✈️', name: 'Vuelos', color: '#6B5BD6' },
    { id: 'barcos', emoji: '⛵', name: 'Barcos', color: '#0EA5E9' },
    { id: 'gasolineras', emoji: '⛽', name: 'Gasolineras', color: '#C47D2A' },
    { id: 'tienda', emoji: '🛍️', name: 'Tienda', color: '#2E9E6B' },
    { id: 'lavanderia', emoji: '👕', name: 'Lavandería', color: '#1485EE' },
    { id: 'belleza', emoji: '💇', name: 'Belleza', color: '#C0392B' },
    { id: 'noticias', emoji: '📰', name: 'Noticias', color: '#6B5BD6' },
  ]},
  { id: 'herramientas', label: 'Herramientas', emoji: '🔧', services: [
    { id: 'id_digital', emoji: '🪪', name: 'ID Digital', color: '#6B5BD6' },
    { id: 'lia', emoji: '🤖', name: 'LIA IA', color: '#1485EE' },
    { id: 'actividad', emoji: '📊', name: 'Actividad', color: '#0E7FA8' },
    { id: 'emergencias', emoji: '🚨', name: 'Emergencias', color: '#C0392B' },
    { id: 'cemac', emoji: '💱', name: 'CEMAC', color: '#00D4AA' },
  ]},
];

function ServicesSection() {
  const [activeCat, setActiveCat] = React.useState('basicos');
  const cat = SERVICE_CATS.find(c => c.id === activeCat) || SERVICE_CATS[0];
  if (Platform.OS !== 'web') return null;
  return (
    <ScrollView style={styles.sectionPad} contentContainerStyle={{ paddingBottom: 32 }}>
      <Text style={styles.servicesTitle}>Servicios</Text>
      <Text style={styles.servicesSubtitle}>Todo lo que necesitas en un solo lugar</Text>
      {/* Category tabs */}
      {/* @ts-ignore */}
      <div style={{ display: 'flex', gap: 8, marginBottom: 24, flexWrap: 'wrap' }}>
        {SERVICE_CATS.map(c => (
          // @ts-ignore
          <button key={c.id} onClick={() => setActiveCat(c.id)} style={{
            padding: '8px 18px', borderRadius: 999, border: 'none', cursor: 'pointer', fontWeight: 600, fontSize: 13,
            background: activeCat === c.id ? 'linear-gradient(135deg,#00D4AA,#0099C8)' : 'rgba(255,255,255,0.06)',
            color: activeCat === c.id ? '#fff' : 'rgba(240,244,255,0.6)',
            transition: 'all 0.2s',
          }}>{c.emoji} {c.label}</button>
        ))}
      </div>
      {/* Services grid */}
      {/* @ts-ignore */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(130px, 1fr))', gap: 14 }}>
        {cat.services.map(s => (
          // @ts-ignore
          <div key={s.id} onClick={() => {}} style={{
            background: 'rgba(28,38,64,0.8)', backdropFilter: 'blur(10px)',
            borderRadius: 16, padding: '20px 12px', display: 'flex', flexDirection: 'column',
            alignItems: 'center', gap: 10, cursor: 'pointer', border: '1px solid rgba(255,255,255,0.06)',
            transition: 'all 0.2s', boxShadow: '0 4px 16px rgba(0,0,0,0.2)',
          }}
          onMouseEnter={(e: any) => { e.currentTarget.style.transform = 'translateY(-3px)'; e.currentTarget.style.borderColor = s.color + '55'; }}
          onMouseLeave={(e: any) => { e.currentTarget.style.transform = 'translateY(0)'; e.currentTarget.style.borderColor = 'rgba(255,255,255,0.06)'; }}>
            {/* @ts-ignore */}
            <div style={{ width: 52, height: 52, borderRadius: 14, background: s.color + '22', border: `1.5px solid ${s.color}44`, display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 26 }}>{s.emoji}</div>
            {/* @ts-ignore */}
            <div style={{ color: '#F0F4FF', fontSize: 12, fontWeight: 600, textAlign: 'center', lineHeight: 1.3 }}>{s.name}</div>
          </div>
        ))}
      </div>
    </ScrollView>
  );
}

// ─── DJANGUE ────────────────────────────────────────────────────────────────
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
    <ScrollView style={styles.sectionPad} contentContainerStyle={{ paddingBottom: 32 }}>
      <Text style={styles.servicesTitle}>Djangue</Text>
      <Text style={styles.servicesSubtitle}>Tandas y grupos de ahorro digitales</Text>
      {loading ? <ActivityIndicator color="#00D4AA" style={{ marginTop: 40 }} /> : groups.length === 0 ? (
        // @ts-ignore
        <div style={{ textAlign: 'center', padding: '48px 24px', background: 'rgba(28,38,64,0.8)', borderRadius: 20, border: '1px solid rgba(255,255,255,0.06)' }}>
          {/* @ts-ignore */}
          <div style={{ fontSize: 48, marginBottom: 16 }}>🤝</div>
          {/* @ts-ignore */}
          <div style={{ color: '#F0F4FF', fontSize: 18, fontWeight: 700, marginBottom: 8 }}>Sin grupos Djangue</div>
          {/* @ts-ignore */}
          <div style={{ color: 'rgba(240,244,255,0.5)', fontSize: 14, lineHeight: 1.6 }}>Crea o únete a un grupo de ahorro desde la app móvil de EGChat.</div>
        </div>
      ) : (
        // @ts-ignore
        <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
          {groups.map((g: any, i: number) => (
            // @ts-ignore
            <div key={i} style={{ background: 'rgba(28,38,64,0.8)', borderRadius: 16, padding: '18px 20px', border: '1px solid rgba(255,255,255,0.06)', display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
              {/* @ts-ignore */}
              <div>
                {/* @ts-ignore */}
                <div style={{ color: '#F0F4FF', fontWeight: 700, fontSize: 15, marginBottom: 4 }}>{g.name || 'Grupo Djangue'}</div>
                {/* @ts-ignore */}
                <div style={{ color: 'rgba(240,244,255,0.5)', fontSize: 13 }}>Turno actual: {g.current_turn || '—'} · {g.members_count || 0} miembros</div>
              </div>
              {/* @ts-ignore */}
              <div style={{ background: 'linear-gradient(135deg,#00D4AA,#0099C8)', borderRadius: 10, padding: '6px 14px', color: '#fff', fontSize: 12, fontWeight: 700 }}>{g.status || 'activo'}</div>
            </div>
          ))}
        </div>
      )}
    </ScrollView>
  );
}

// ─── MINI-APPS ───────────────────────────────────────────────────────────────
const MINI_APPS = [
  { id: 'supermercado', emoji: '🛒', name: 'Supermercado', color: '#2E9E6B' },
  { id: 'comida', emoji: '🍔', name: 'Comida a domicilio', color: '#C0392B' },
  { id: 'juegos', emoji: '🎮', name: 'Juegos', color: '#6B5BD6' },
  { id: 'musica', emoji: '🎵', name: 'Música', color: '#F59E0B' },
  { id: 'noticias', emoji: '📰', name: 'Noticias GQ', color: '#1485EE' },
  { id: 'farmacia', emoji: '💊', name: 'Farmacia', color: '#C0392B' },
  { id: 'educacion', emoji: '🎓', name: 'Educación', color: '#8B5CF6' },
  { id: 'transporte', emoji: '🚌', name: 'Transporte', color: '#F59E0B' },
];

function MiniAppsSection() {
  if (Platform.OS !== 'web') return null;
  return (
    <ScrollView style={styles.sectionPad} contentContainerStyle={{ paddingBottom: 32 }}>
      <Text style={styles.servicesTitle}>Mini-Apps</Text>
      <Text style={styles.servicesSubtitle}>Aplicaciones integradas en EGChat</Text>
      {/* @ts-ignore */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(140px, 1fr))', gap: 14, marginBottom: 24 }}>
        {MINI_APPS.map(app => (
          // @ts-ignore
          <div key={app.id} style={{
            background: 'rgba(28,38,64,0.8)', backdropFilter: 'blur(10px)',
            borderRadius: 16, padding: '24px 12px', display: 'flex', flexDirection: 'column',
            alignItems: 'center', gap: 12, cursor: 'pointer', border: '1px solid rgba(255,255,255,0.06)',
            transition: 'all 0.2s',
          }}
          onMouseEnter={(e: any) => { e.currentTarget.style.transform = 'translateY(-3px)'; e.currentTarget.style.borderColor = app.color + '55'; }}
          onMouseLeave={(e: any) => { e.currentTarget.style.transform = ''; e.currentTarget.style.borderColor = 'rgba(255,255,255,0.06)'; }}>
            {/* @ts-ignore */}
            <div style={{ width: 56, height: 56, borderRadius: 16, background: app.color + '22', border: `1.5px solid ${app.color}55`, display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 28 }}>{app.emoji}</div>
            {/* @ts-ignore */}
            <div style={{ color: '#F0F4FF', fontSize: 13, fontWeight: 600, textAlign: 'center' }}>{app.name}</div>
          </div>
        ))}
      </div>
      {/* @ts-ignore */}
      <div style={{ background: 'rgba(59,130,246,0.1)', border: '1px solid rgba(59,130,246,0.2)', borderRadius: 14, padding: '16px 20px', textAlign: 'center' }}>
        {/* @ts-ignore */}
        <div style={{ color: '#F0F4FF', fontSize: 14, fontWeight: 600, marginBottom: 4 }}>💡 Más mini-apps disponibles</div>
        {/* @ts-ignore */}
        <div style={{ color: 'rgba(240,244,255,0.5)', fontSize: 13 }}>Accede a todas las mini-apps desde la app móvil de EGChat.</div>
      </div>
    </ScrollView>
  );
}

// ─── SETTINGS ────────────────────────────────────────────────────────────────
const SETTINGS_SECTIONS = [
  { key: 'cuenta', label: 'Cuenta', emoji: '👤', color: '#3B82F6', items: [
    { label: 'Perfil', emoji: '👤', desc: 'Nombre, foto, estado' },
    { label: 'Seguridad de cuenta', emoji: '🔐', desc: 'Contraseña y verificación' },
    { label: 'Mi información', emoji: '📋', desc: 'Datos personales' },
    { label: 'Actualizar KYC', emoji: '🪪', desc: 'Verificación de identidad' },
    { label: 'Dispositivos vinculados', emoji: '💻', desc: 'Sesiones activas' },
  ]},
  { key: 'general', label: 'General', emoji: '⚙️', color: '#00D4AA', items: [
    { label: 'Idioma', emoji: '🌍', desc: 'ES · FR · EN · PT' },
    { label: 'Notificaciones', emoji: '🔔', desc: 'Alertas y sonidos' },
    { label: 'Interfaz y pantalla', emoji: '🎨', desc: 'Tema y apariencia' },
    { label: 'Permisos de amigos', emoji: '👥', desc: 'Quién puede contactarte' },
    { label: 'Almacenamiento', emoji: '💾', desc: 'Gestión de archivos' },
    { label: 'Sonidos', emoji: '🔊', desc: 'Tonos y alertas' },
  ]},
  { key: 'funciones', label: 'Funciones', emoji: '✨', color: '#8B5CF6', items: [
    { label: 'Chat', emoji: '💬', desc: 'Configuración de mensajes' },
    { label: 'Llamadas', emoji: '📞', desc: 'Audio y vídeo' },
    { label: 'Historial de llamadas', emoji: '📱', desc: 'Registro de llamadas' },
    { label: 'Historial de chat', emoji: '📂', desc: 'Respaldo y exportar' },
    { label: 'Otras funciones', emoji: '🔧', desc: 'Funciones avanzadas' },
  ]},
  { key: 'ayuda', label: 'Ayuda', emoji: '❓', color: '#F59E0B', items: [
    { label: 'Registro de actividad', emoji: '📊', desc: 'Historial de acciones' },
    { label: 'Comentarios', emoji: '💬', desc: 'Enviar sugerencias' },
    { label: 'Acerca de EGChat', emoji: 'ℹ️', desc: 'v2.5.5 · Región CEMAC' },
  ]},
];

function SettingsSection({ user, onLogout }: { user: any; onLogout: () => void }) {
  const [expanded, setExpanded] = React.useState<string | null>('cuenta');
  const name = user?.full_name || 'Usuario';
  const phone = user?.phone || '';
  const avatar = user?.avatar_url;
  const toggle = (key: string) => setExpanded(prev => prev === key ? null : key);
  if (Platform.OS !== 'web') return null;
  return (
    <ScrollView style={styles.sectionPad} contentContainerStyle={{ paddingBottom: 40 }}>
      {/* Profile card */}
      {/* @ts-ignore */}
      <div style={{ display: 'flex', alignItems: 'center', gap: 20, padding: '24px', background: 'rgba(28,38,64,0.8)', backdropFilter: 'blur(10px)', borderRadius: 20, border: '1px solid rgba(255,255,255,0.08)', marginBottom: 24, boxShadow: '0 8px 32px rgba(0,0,0,0.3)' }}>
        {/* @ts-ignore */}
        <div style={{ position: 'relative' }}>
          {/* @ts-ignore */}
          <div style={{ width: 72, height: 72, borderRadius: 36, background: 'linear-gradient(135deg,#00D4AA,#3B82F6)', display: 'flex', alignItems: 'center', justifyContent: 'center', overflow: 'hidden', border: '2px solid rgba(0,212,170,0.4)' }}>
            {avatar
              // @ts-ignore
              ? <img src={avatar} style={{ width: 72, height: 72, borderRadius: 36, objectFit: 'cover' }} />
              // @ts-ignore
              : <span style={{ color: '#fff', fontWeight: 800, fontSize: 28 }}>{name[0]?.toUpperCase()}</span>}
          </div>
        </div>
        {/* @ts-ignore */}
        <div style={{ flex: 1 }}>
          {/* @ts-ignore */}
          <div style={{ color: '#F0F4FF', fontWeight: 800, fontSize: 20, marginBottom: 4 }}>{name}</div>
          {/* @ts-ignore */}
          <div style={{ color: 'rgba(240,244,255,0.5)', fontSize: 13, marginBottom: 8 }}>{phone}</div>
          {/* @ts-ignore */}
          <div style={{ display: 'inline-flex', alignItems: 'center', gap: 5, background: 'rgba(34,197,94,0.15)', border: '1px solid rgba(34,197,94,0.3)', borderRadius: 999, padding: '3px 10px' }}>
            {/* @ts-ignore */}
            <div style={{ width: 7, height: 7, borderRadius: '50%', background: '#22C55E' }} />
            {/* @ts-ignore */}
            <span style={{ color: '#22C55E', fontSize: 12, fontWeight: 600 }}>Verificado</span>
          </div>
        </div>
        {/* @ts-ignore */}
        <div style={{ textAlign: 'right' }}>
          {/* @ts-ignore */}
          <div style={{ color: 'rgba(240,244,255,0.4)', fontSize: 11, marginBottom: 4 }}>Versión web</div>
          {/* @ts-ignore */}
          <div style={{ color: '#00D4AA', fontWeight: 700, fontSize: 14 }}>2.5.5</div>
          {/* @ts-ignore */}
          <div style={{ color: 'rgba(240,244,255,0.4)', fontSize: 11, marginTop: 6 }}>Región</div>
          {/* @ts-ignore */}
          <div style={{ color: '#F0F4FF', fontWeight: 600, fontSize: 13 }}>CEMAC</div>
        </div>
      </div>

      {/* Settings sections */}
      {SETTINGS_SECTIONS.map(sec => (
        // @ts-ignore
        <div key={sec.key} style={{ marginBottom: 12, background: 'rgba(28,38,64,0.8)', backdropFilter: 'blur(10px)', borderRadius: 16, border: '1px solid rgba(255,255,255,0.06)', overflow: 'hidden' }}>
          {/* Section header */}
          {/* @ts-ignore */}
          <div onClick={() => toggle(sec.key)} style={{ display: 'flex', alignItems: 'center', padding: '16px 20px', cursor: 'pointer', gap: 12, userSelect: 'none' }}
            onMouseEnter={(e: any) => e.currentTarget.style.background = 'rgba(255,255,255,0.03)'}
            onMouseLeave={(e: any) => e.currentTarget.style.background = 'transparent'}>
            {/* @ts-ignore */}
            <div style={{ width: 36, height: 36, borderRadius: 10, background: sec.color + '22', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 18 }}>{sec.emoji}</div>
            {/* @ts-ignore */}
            <div style={{ flex: 1, color: '#F0F4FF', fontWeight: 700, fontSize: 15 }}>{sec.label}</div>
            {/* @ts-ignore */}
            <div style={{ color: 'rgba(240,244,255,0.4)', fontSize: 18, transform: expanded === sec.key ? 'rotate(180deg)' : 'rotate(0)', transition: 'transform 0.2s' }}>›</div>
          </div>
          {/* Items */}
          {expanded === sec.key && (
            // @ts-ignore
            <div style={{ borderTop: '1px solid rgba(255,255,255,0.05)' }}>
              {sec.items.map((item, i) => (
                // @ts-ignore
                <div key={i} style={{ display: 'flex', alignItems: 'center', padding: '14px 20px', gap: 14, borderBottom: i < sec.items.length-1 ? '1px solid rgba(255,255,255,0.04)' : 'none', cursor: 'pointer' }}
                  onMouseEnter={(e: any) => e.currentTarget.style.background = 'rgba(255,255,255,0.03)'}
                  onMouseLeave={(e: any) => e.currentTarget.style.background = 'transparent'}>
                  {/* @ts-ignore */}
                  <div style={{ fontSize: 20, width: 28, textAlign: 'center' }}>{item.emoji}</div>
                  {/* @ts-ignore */}
                  <div style={{ flex: 1 }}>
                    {/* @ts-ignore */}
                    <div style={{ color: '#F0F4FF', fontSize: 14, fontWeight: 600 }}>{item.label}</div>
                    {/* @ts-ignore */}
                    <div style={{ color: 'rgba(240,244,255,0.4)', fontSize: 12, marginTop: 1 }}>{item.desc}</div>
                  </div>
                  {/* @ts-ignore */}
                  <div style={{ color: 'rgba(240,244,255,0.3)', fontSize: 16 }}>›</div>
                </div>
              ))}
            </div>
          )}
        </div>
      ))}

      {/* Logout */}
      {/* @ts-ignore */}
      <div style={{ marginTop: 16 }}>
        {/* @ts-ignore */}
        <button onClick={onLogout} style={{ width: '100%', padding: '14px', borderRadius: 14, border: '1px solid rgba(248,113,113,0.3)', background: 'rgba(248,113,113,0.08)', color: '#F87171', fontSize: 15, fontWeight: 700, cursor: 'pointer', transition: 'all 0.2s', fontFamily: FONT }}
          onMouseEnter={(e: any) => { e.currentTarget.style.background = 'rgba(248,113,113,0.15)'; }}
          onMouseLeave={(e: any) => { e.currentTarget.style.background = 'rgba(248,113,113,0.08)'; }}>
          Cerrar sesión
        </button>
      </div>
    </ScrollView>
  );
}

// ─── Sidebar ──────────────────────────────────────────────────────────────────
function Sidebar({
  section, setSection, user, balance,
}: {
  section: string;
  setSection: (s: any) => void;
  user: any;
  balance: string;
}) {
  const NAV = [
    { key: 'chats', icon: 'chat', label: 'Chats' },
    { key: 'wallet', icon: 'wallet', label: 'Cartera' },
    { key: 'lia', icon: 'lia', label: 'LIA' },
    { key: 'services', icon: 'services', label: 'Servicios' },
    { key: 'djangue', icon: 'people', label: 'Djangue' },
    { key: 'miniapps', icon: 'apps', label: 'Mini-Apps' },
    { key: 'settings', icon: 'settings', label: 'Ajustes' },
  ];

  if (Platform.OS === 'web') {
    return (
      // @ts-ignore
      <div style={{
        width: 264,
        flexShrink: 0,
        background: C.bgSidebar,
        borderRight: `1px solid ${C.border}`,
        display: 'flex',
        flexDirection: 'column',
        fontFamily: FONT,
      }}>
        {/* Logo */}
        {/* @ts-ignore */}
        <div style={{ display: 'flex', alignItems: 'center', gap: 12, padding: '20px 18px 16px', borderBottom: `1px solid ${C.border}` }}>
          <LogoImg size={40} />
          {/* @ts-ignore */}
          <div className="egchat-gradient-name" style={{ fontSize: 21, fontWeight: '800', letterSpacing: -0.3 }}>
            EGChat
          </div>
        </div>

        {/* Nav */}
        {/* @ts-ignore */}
        <div style={{ flex: 1, padding: '12px 10px', display: 'flex', flexDirection: 'column', gap: 4 }}>
          {NAV.map(item => {
            const active = section === item.key;
            return (
              // @ts-ignore
              <div
                key={item.key}
                onClick={() => setSection(item.key)}
                style={{
                  display: 'flex', alignItems: 'center', gap: 12,
                  padding: '11px 14px',
                  borderRadius: 10,
                  cursor: 'pointer',
                  transition: 'all 0.2s ease',
                  background: active ? C.bgActive : 'transparent',
                  borderLeft: active ? '3px solid #00D4AA' : '3px solid transparent',
                  color: active ? '#fff' : C.textDim,
                  fontSize: 14,
                  fontWeight: active ? '700' : '500',
                }}
                onMouseEnter={(e: any) => { if (!active) e.currentTarget.style.background = C.bgHover; }}
                onMouseLeave={(e: any) => { if (!active) e.currentTarget.style.background = 'transparent'; }}
              >
                <SvgIcon
                  d={ICON_PATHS[item.icon]}
                  size={20}
                  color={active ? C.accent : (item.key === 'lia' ? C.accentPurple : C.textDim)}
                />
                {item.label}
              </div>
            );
          })}
        </div>

        {/* Usuario + saldo */}
        {/* @ts-ignore */}
        <div style={{ padding: '14px 14px 18px', borderTop: `1px solid ${C.border}`, display: 'flex', flexDirection: 'column', gap: 10 }}>
          {/* @ts-ignore */}
          <div style={{
            display: 'flex', alignItems: 'center', gap: 10,
            padding: '9px 14px',
            borderRadius: 999,
            background: 'rgba(0,212,170,0.1)',
            border: `1px solid ${C.borderAccent}`,
          }}>
            <SvgIcon d={ICON_PATHS.wallet} size={15} color={C.accent} />
            {/* @ts-ignore */}
            <div style={{ color: C.textDim, fontSize: 12, flex: 1 }}>Saldo</div>
            {/* @ts-ignore */}
            <div style={{ color: C.accent, fontSize: 13, fontWeight: '700' }}>{balance}</div>
          </div>
          {/* @ts-ignore */}
          <div style={{ display: 'flex', alignItems: 'center', gap: 10, padding: '0 4px' }}>
            <Avatar url={user?.avatar_url} name={user?.full_name} size={32} />
            {/* @ts-ignore */}
            <div style={{
              color: C.text, fontSize: 13, fontWeight: '600',
              overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', flex: 1,
            }}>
              {user?.full_name || 'Usuario'}
            </div>
          </div>
        </div>
      </div>
    );
  }

  // Fallback nativo (no se usa en web)
  return (
    <View style={styles.sidebar}>
      <View style={styles.sidebarLogo}>
        <LogoImg size={32} spin={false} />
        <Text style={styles.sidebarLogoText}>EGChat</Text>
      </View>
      <View style={styles.sidebarNav}>
        {NAV.map(item => (
          <TouchableOpacity
            key={item.key}
            style={[styles.navItem, section === item.key && styles.navItemActive]}
            onPress={() => setSection(item.key)}
          >
            <Icon name={item.icon} size={18} color={section === item.key ? C.accent : C.textDim} />
            <Text style={[styles.navLabel, section === item.key && styles.navLabelActive]}>{item.label}</Text>
          </TouchableOpacity>
        ))}
      </View>
      <View style={styles.sidebarBottom}>
        <View style={styles.sidebarBalanceRow}>
          <Text style={styles.sidebarBalanceLabel}>Saldo</Text>
          <Text style={styles.sidebarBalanceVal}>{balance}</Text>
        </View>
        <View style={styles.sidebarUserRow}>
          <Avatar url={user?.avatar_url} name={user?.full_name} size={32} />
          <Text style={styles.sidebarUserName} numberOfLines={1}>
            {user?.full_name || 'Usuario'}
          </Text>
        </View>
      </View>
    </View>
  );
}

// ─── Main App shell (authenticated) ──────────────────────────────────────────
function AppShell({ user: initialUser }: { user: any }) {
  const [section, setSection] = useState<'chats' | 'wallet' | 'lia' | 'services' | 'djangue' | 'miniapps' | 'settings'>('chats');
  const [user, setUser] = useState(initialUser);
  const [balance, setBalance] = useState<string>('—');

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

  const handleLogout = async () => {
    try { await authAPI.logout(); } catch {}
    if (Platform.OS === 'web') {
      try { localStorage.removeItem('egchat_token'); } catch {}
      (window as any).location.reload();
    }
  };

  const renderSection = () => {
    switch (section) {
      case 'chats':
        return <ChatsSection userId={user?.id || ''} />;
      case 'wallet':
        return <WalletSection />;
      case 'lia':
        return <LiaSection />;
      case 'services':
        return <ServicesSection />;
      case 'djangue':
        return <DjangueSection />;
      case 'miniapps':
        return <MiniAppsSection />;
      case 'settings':
        return <SettingsSection user={user} onLogout={handleLogout} />;
      default:
        return null;
    }
  };

  return (
    <View style={styles.shell}>
      <WebStyle css={GLOBAL_CSS} />
      <Sidebar section={section} setSection={setSection} user={user} balance={balance} />
      <View style={styles.mainContent}>
        {renderSection()}
      </View>
    </View>
  );
}

// ─── Root component ──────────────────────────────────────────────────────────
export default function WebApp() {
  const router = useRouter();
  const [checking, setChecking] = useState(true);
  const [user, setUser] = useState<any>(null);

  // Redirect on narrow screen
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

  // Check existing session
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
      <View style={styles.loadingScreen}>
        <ActivityIndicator color={C.accent} size="large" />
        <Text style={[styles.textDim, { marginTop: 16 }]}>Cargando EGChat…</Text>
      </View>
    );
  }

  if (!user) {
    return <LoginScreen onLogin={setUser} />;
  }

  return <AppShell user={user} />;
}

// ─── Styles ──────────────────────────────────────────────────────────────────
const styles = StyleSheet.create({
  loadingScreen: {
    flex: 1,
    backgroundColor: C.bg,
    alignItems: 'center',
    justifyContent: 'center',
  },
  textDim: {
    color: C.textDim,
    fontSize: 15,
  },
  logoFallback: {
    backgroundColor: C.bgCard,
    alignItems: 'center',
    justifyContent: 'center',
  },
  liaFallbackBubble: {
    backgroundColor: C.accentPurple,
    alignItems: 'center',
    justifyContent: 'center',
  },

  // Login
  loginBg: {
    flex: 1,
    backgroundColor: C.bg,
    alignItems: 'center',
    justifyContent: 'center',
    minHeight: 600,
  },
  loginCard: {
    backgroundColor: 'rgba(22,30,53,0.9)',
    borderRadius: 24,
    padding: 40,
    width: 410,
    maxWidth: '90%' as any,
    alignItems: 'center',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 24 },
    shadowOpacity: 0.45,
    shadowRadius: 48,
    borderWidth: 1,
    borderColor: C.border,
  },
  logoWrap: {
    marginBottom: 18,
  },
  loginTitle: {
    color: C.text,
    fontSize: 30,
    fontWeight: '800',
    letterSpacing: -0.5,
    marginBottom: 6,
  },
  loginSubtitle: {
    color: C.textDim,
    fontSize: 14,
    marginBottom: 26,
  },
  tabRow: {
    flexDirection: 'row',
    backgroundColor: C.bgCard,
    borderRadius: 12,
    padding: 4,
    marginBottom: 24,
    width: '100%',
  },
  tabBtn: {
    flex: 1,
    paddingVertical: 9,
    borderRadius: 9,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 7,
  },
  tabBtnActive: {
    backgroundColor: C.bgActive,
    borderWidth: 1,
    borderColor: C.borderAccent,
  },
  tabBtnText: {
    color: C.textDim,
    fontSize: 13,
    fontWeight: '600',
  },
  tabBtnTextActive: {
    color: C.text,
  },
  loginFooter: {
    color: C.textFaint,
    fontSize: 12,
    marginTop: 22,
    textAlign: 'center',
  },

  // Password form
  pwForm: {
    width: '100%',
  },
  inputLabel: {
    color: C.textDim,
    fontSize: 11,
    fontWeight: '700',
    marginBottom: 7,
    textTransform: 'uppercase',
    letterSpacing: 0.8,
  },
  input: {
    backgroundColor: C.bgCard,
    borderWidth: 1,
    borderColor: C.border,
    borderRadius: 10,
    paddingHorizontal: 14,
    paddingVertical: 11,
    color: C.text,
    fontSize: 15,
    marginBottom: 14,
    width: '100%',
  },
  phoneRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 14,
  },
  prefixBadge: {
    backgroundColor: C.bgCard,
    borderWidth: 1,
    borderColor: C.border,
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 11,
    marginRight: 8,
  },
  prefixText: {
    color: C.text,
    fontSize: 15,
    fontWeight: '600',
  },
  phoneInput: {
    flex: 1,
    marginBottom: 0,
  },
  errorText: {
    color: C.red,
    fontSize: 13,
    marginBottom: 10,
    textAlign: 'center',
  },
  loginBtn: {
    borderRadius: 12,
    paddingVertical: 14,
    alignItems: 'center',
    marginTop: 4,
    width: '100%',
    backgroundColor: C.accent,
  },
  loginBtnText: {
    color: '#04121B',
    fontWeight: '800',
    fontSize: 16,
    letterSpacing: 0.3,
  },

  // QR
  qrContainer: {
    alignItems: 'center',
    width: '100%',
  },
  qrBox: {
    width: 256,
    height: 256,
    backgroundColor: '#fff',
    borderRadius: 16,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 16,
    overflow: 'hidden',
  },
  qrPlaceholder: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  qrSteps: {
    marginBottom: 16,
    width: '100%',
  },
  qrStep: {
    color: C.textDim,
    fontSize: 13,
    textAlign: 'center',
    marginBottom: 4,
  },
  qrRefreshBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: 20,
    paddingVertical: 9,
    backgroundColor: C.bgCard,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: C.borderAccent,
  },
  qrRefreshText: {
    color: C.accent,
    fontSize: 13,
    fontWeight: '700',
  },

  // Avatar
  avatarPlaceholder: {
    backgroundColor: C.bgActive,
    alignItems: 'center',
    justifyContent: 'center',
  },

  // Shell layout
  shell: {
    flex: 1,
    flexDirection: 'row',
    backgroundColor: C.bg,
    minHeight: 600,
  },
  sidebar: {
    width: 264,
    backgroundColor: C.bgSidebar,
    borderRightWidth: 1,
    borderRightColor: C.border,
    flexDirection: 'column',
  },
  sidebarLogo: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 20,
    paddingBottom: 16,
    borderBottomWidth: 1,
    borderBottomColor: C.border,
    gap: 10,
  },
  sidebarLogoText: {
    color: C.text,
    fontSize: 20,
    fontWeight: '800',
    letterSpacing: -0.3,
  },
  sidebarNav: {
    flex: 1,
    paddingTop: 8,
    paddingHorizontal: 10,
  },
  navItem: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 14,
    paddingVertical: 11,
    borderRadius: 10,
    marginBottom: 2,
    gap: 12,
  },
  navItemActive: {
    backgroundColor: C.bgActive,
    borderLeftWidth: 3,
    borderLeftColor: C.accent,
  },
  navLabel: {
    color: C.textDim,
    fontSize: 14,
    fontWeight: '500',
  },
  navLabelActive: {
    color: '#fff',
    fontWeight: '700',
  },
  sidebarBottom: {
    padding: 16,
    borderTopWidth: 1,
    borderTopColor: C.border,
  },
  sidebarBalanceRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 12,
    backgroundColor: 'rgba(0,212,170,0.1)',
    borderRadius: 999,
    padding: 10,
    paddingHorizontal: 14,
    borderWidth: 1,
    borderColor: C.borderAccent,
  },
  sidebarBalanceLabel: {
    color: C.textDim,
    fontSize: 12,
  },
  sidebarBalanceVal: {
    color: C.accent,
    fontSize: 13,
    fontWeight: '700',
  },
  sidebarUserRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  sidebarUserName: {
    color: C.text,
    fontSize: 14,
    fontWeight: '600',
    marginLeft: 10,
    flex: 1,
  },
  mainContent: {
    flex: 1,
    backgroundColor: C.bg,
    overflow: 'hidden',
  },

  // Section shared
  sectionHeader: {
    paddingHorizontal: 18,
    paddingVertical: 16,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  sectionTitle: {
    color: C.text,
    fontSize: 17,
    fontWeight: '800',
    letterSpacing: -0.3,
  },
  sectionCount: {
    color: C.accent,
    fontSize: 12,
    fontWeight: '700',
    backgroundColor: 'rgba(0,212,170,0.12)',
    borderRadius: 8,
    paddingHorizontal: 8,
    paddingVertical: 2,
    overflow: 'hidden',
  },
  searchRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: C.bgCard,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: C.border,
    marginHorizontal: 14,
    marginBottom: 10,
    paddingHorizontal: 12,
  },
  searchInput: {
    flex: 1,
    color: C.text,
    fontSize: 13,
    paddingVertical: 9,
  },
  sectionPad: {
    flex: 1,
    padding: 28,
  },
  subsectionTitle: {
    color: C.text,
    fontSize: 15,
    fontWeight: '700',
    marginBottom: 14,
    marginTop: 4,
  },
  emptyText: {
    color: C.textDim,
    fontSize: 14,
    textAlign: 'center',
    marginTop: 10,
  },
  chatListEmpty: {
    alignItems: 'center',
    marginTop: 48,
  },

  // Chats
  chatsLayout: {
    flex: 1,
    flexDirection: 'row',
  },
  chatListCol: {
    width: 300,
    backgroundColor: C.bgPanel,
    borderRightWidth: 1,
    borderRightColor: C.border,
  },
  chatWindowCol: {
    flex: 1,
    backgroundColor: C.bg,
  },
  chatItem: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 12,
    paddingHorizontal: 14,
    borderBottomWidth: 1,
    borderBottomColor: C.border,
  },
  chatItemActive: {
    backgroundColor: C.bgActive,
    borderLeftWidth: 3,
    borderLeftColor: C.accent,
  },
  chatItemInfo: {
    flex: 1,
    marginLeft: 12,
  },
  chatItemHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 3,
  },
  chatItemName: {
    color: C.text,
    fontSize: 14,
    fontWeight: '600',
    flex: 1,
  },
  chatItemTime: {
    color: C.textFaint,
    fontSize: 11,
    marginLeft: 6,
  },
  chatItemFooter: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  chatItemLast: {
    color: C.textDim,
    fontSize: 12,
    flex: 1,
  },
  unreadBadge: {
    backgroundColor: C.accent,
    borderRadius: 10,
    minWidth: 20,
    height: 20,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 5,
    marginLeft: 6,
  },
  unreadText: {
    color: '#04121B',
    fontSize: 11,
    fontWeight: '700',
  },
  noChatSelected: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  noChatArt: {
    padding: 22,
    borderRadius: 32,
    backgroundColor: C.bgCard,
    borderWidth: 1,
    borderColor: C.border,
    marginBottom: 18,
  },
  noChatText: {
    color: C.text,
    fontSize: 16,
    fontWeight: '600',
  },
  noChatSub: {
    color: C.textFaint,
    fontSize: 13,
    marginTop: 6,
  },

  // Chat panel
  chatPanel: {
    flex: 1,
    flexDirection: 'column',
  },
  chatPanelHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 14,
    paddingHorizontal: 20,
    backgroundColor: C.bgPanel,
    borderBottomWidth: 1,
    borderBottomColor: C.border,
  },
  chatPanelName: {
    color: C.text,
    fontSize: 15,
    fontWeight: '700',
  },
  statusRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginTop: 2,
  },
  statusDot: {
    width: 7,
    height: 7,
    borderRadius: 4,
    backgroundColor: C.green,
  },
  chatPanelSub: {
    color: C.textDim,
    fontSize: 12,
  },
  headerActions: {
    flexDirection: 'row',
    gap: 8,
  },
  headerActionBtn: {
    width: 34,
    height: 34,
    borderRadius: 10,
    backgroundColor: C.bgCard,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: C.border,
  },
  msgArea: {
    flex: 1,
    paddingHorizontal: 20,
  },
  msgAreaContent: {
    paddingVertical: 18,
  },
  bubble: {
    maxWidth: '65%' as any,
    marginVertical: 3,
    paddingHorizontal: 14,
    paddingVertical: 9,
    borderRadius: 14,
  },
  bubbleMine: {
    alignSelf: 'flex-end',
    backgroundColor: C.accent,
    borderBottomRightRadius: 4,
  },
  bubbleTheirs: {
    alignSelf: 'flex-start',
    backgroundColor: C.bgCard,
    borderBottomLeftRadius: 4,
  },
  bubbleText: {
    color: C.text,
    fontSize: 14,
    lineHeight: 20,
  },
  bubbleTime: {
    color: C.textFaint,
    fontSize: 10,
    textAlign: 'right',
    marginTop: 3,
  },
  msgInputRow: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 14,
    paddingHorizontal: 20,
    backgroundColor: C.bgPanel,
    borderTopWidth: 1,
    borderTopColor: C.border,
    gap: 10,
  },
  msgInput: {
    flex: 1,
    backgroundColor: C.bgCard,
    borderWidth: 1,
    borderColor: C.border,
    borderRadius: 22,
    paddingHorizontal: 16,
    paddingVertical: 11,
    color: C.text,
    fontSize: 14,
    maxHeight: 100,
  },
  sendBtn: {
    width: 42,
    height: 42,
    borderRadius: 14,
    backgroundColor: C.accent,
    alignItems: 'center',
    justifyContent: 'center',
  },
  sendBtnPurple: {
    backgroundColor: C.accentPurple,
  },
  sendBtnText: {
    color: '#04121B',
    fontSize: 16,
    fontWeight: '700',
  },

  // Wallet
  balanceCardFallback: {
    backgroundColor: C.accentGold,
    borderRadius: 20,
    padding: 28,
    marginBottom: 24,
  },
  balanceLabelFallback: {
    color: 'rgba(255,255,255,0.8)',
    fontSize: 13,
    marginBottom: 8,
    fontWeight: '600',
  },
  balanceAmtFallback: {
    color: '#fff',
    fontSize: 38,
    fontWeight: '800',
  },
  walletActions: {
    flexDirection: 'row',
    gap: 14,
    marginBottom: 28,
  },
  walletActionBtn: {
    flex: 1,
    paddingVertical: 14,
    borderRadius: 14,
    alignItems: 'center',
    backgroundColor: C.accent,
  },
  walletActionText: {
    color: '#fff',
    fontWeight: '700',
    fontSize: 15,
  },
  txRow: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: C.bgCard,
    borderRadius: 14,
    padding: 14,
    marginBottom: 10,
    borderWidth: 1,
    borderColor: C.border,
  },
  txIcon: {
    width: 40,
    height: 40,
    borderRadius: 13,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 14,
  },
  txInfo: {
    flex: 1,
  },
  txConcept: {
    color: C.text,
    fontSize: 14,
    fontWeight: '600',
    marginBottom: 2,
  },
  txDate: {
    color: C.textFaint,
    fontSize: 12,
  },
  txAmount: {
    fontSize: 14,
    fontWeight: '700',
  },

  // LIA
  liaLayout: {
    flex: 1,
    flexDirection: 'column',
  },
  liaBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 16,
    paddingHorizontal: 20,
    backgroundColor: C.accentPurple,
  },
  liaAvatarFallback: {
    width: 44,
    height: 44,
    borderRadius: 14,
    backgroundColor: 'rgba(255,255,255,0.15)',
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 12,
  },
  liaName: {
    color: '#fff',
    fontSize: 16,
    fontWeight: '800',
  },
  liaTag: {
    color: 'rgba(255,255,255,0.8)',
    fontSize: 12,
    marginTop: 1,
  },
  liaMessages: {
    flex: 1,
    paddingHorizontal: 24,
    backgroundColor: C.bg,
  },
  liaMessagesContent: {
    paddingVertical: 18,
    alignItems: 'flex-start',
  },
  liaWelcome: {
    alignItems: 'center',
    marginTop: 48,
    paddingHorizontal: 40,
  },
  liaWelcomeTitle: {
    color: C.text,
    fontSize: 18,
    fontWeight: '700',
    marginTop: 16,
  },
  liaWelcomeText: {
    color: C.textDim,
    fontSize: 14,
    textAlign: 'center',
    marginTop: 8,
    lineHeight: 21,
  },
  liaMsgWrap: {
    maxWidth: '70%' as any,
    marginVertical: 4,
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderRadius: 14,
    minHeight: 36,
    justifyContent: 'center',
  },
  liaMsgUser: {
    alignSelf: 'flex-end',
    backgroundColor: C.bgActive,
    borderBottomRightRadius: 4,
  },
  liaMsgAssistant: {
    alignSelf: 'flex-start',
    backgroundColor: C.accentPurple,
    borderBottomLeftRadius: 4,
  },
  liaMsgText: {
    color: C.text,
    fontSize: 14,
    lineHeight: 21,
  },

  // Services
  servicesWrap: {
    alignItems: 'flex-start',
  },
  servicesTitle: {
    color: C.text,
    fontSize: 22,
    fontWeight: '800',
    letterSpacing: -0.4,
  },
  servicesSubtitle: {
    color: C.textDim,
    fontSize: 14,
    marginTop: 4,
    marginBottom: 24,
  },
  servicesGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 16,
    width: '100%',
  },
  serviceCard: {
    backgroundColor: C.bgCard,
    borderRadius: 18,
    padding: 20,
    borderWidth: 1,
    borderColor: C.border,
    width: 220,
    minWidth: 200,
  },
  serviceCardName: {
    color: C.text,
    fontSize: 15,
    fontWeight: '700',
    marginBottom: 6,
  },
  serviceCardDesc: {
    color: C.textDim,
    fontSize: 12,
    lineHeight: 18,
  },

  // Settings
  settingsWrap: {
    alignItems: 'stretch',
  },
  profileCard: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: C.bgCard,
    borderRadius: 18,
    padding: 22,
    marginBottom: 28,
    borderWidth: 1,
    borderColor: C.border,
  },
  profileName: {
    color: C.text,
    fontSize: 22,
    fontWeight: '800',
    marginBottom: 4,
  },
  profilePhone: {
    color: C.textDim,
    fontSize: 14,
    marginBottom: 10,
  },
  profileBadge: {
    backgroundColor: 'rgba(0,212,170,0.12)',
    paddingHorizontal: 12,
    paddingVertical: 4,
    borderRadius: 999,
    alignSelf: 'flex-start',
    borderWidth: 1,
    borderColor: C.borderAccent,
  },
  profileBadgeText: {
    color: C.accent,
    fontSize: 12,
    fontWeight: '700',
  },
  settingsGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 16,
    width: '100%',
  },
  settingsCardWrap: {
    width: '48%' as any,
    minWidth: 280,
    flexGrow: 1,
  },
  settingsCard: {
    backgroundColor: C.bgCard,
    borderRadius: 18,
    padding: 20,
    borderWidth: 1,
    borderColor: C.border,
    position: 'relative',
    minHeight: 130,
  },
  settingsCardOpen: {
    borderColor: C.borderAccent,
    backgroundColor: C.bgHover,
  },
  settingsCardIcon: {
    width: 46,
    height: 46,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 14,
  },
  settingsCardTitle: {
    color: C.text,
    fontSize: 16,
    fontWeight: '700',
    marginBottom: 4,
  },
  settingsCardDesc: {
    color: C.textDim,
    fontSize: 13,
    lineHeight: 19,
  },
  settingsCardChevron: {
    position: 'absolute',
    top: 20,
    right: 18,
    color: C.textFaint,
    fontSize: 22,
    fontWeight: '700',
  },
  settingsRows: {
    marginTop: 4,
    backgroundColor: C.bgPanel,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: C.border,
    paddingVertical: 6,
    paddingHorizontal: 14,
  },
  settingsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingVertical: 12,
  },
  settingsRowBorder: {
    borderTopWidth: 1,
    borderTopColor: C.border,
  },
  settingsRowLabel: {
    color: C.text,
    fontSize: 14,
    flex: 1,
  },
  logoutBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    backgroundColor: 'rgba(248,113,113,0.08)',
    borderRadius: 12,
    paddingVertical: 13,
    marginTop: 28,
    borderWidth: 1,
    borderColor: 'rgba(248,113,113,0.2)',
  },
  logoutBtnText: {
    color: C.red,
    fontWeight: '600',
    fontSize: 14,
  },
  appFooter: {
    alignItems: 'center',
    marginTop: 22,
  },
  appFooterText: {
    color: C.textFaint,
    fontSize: 12,
  },
});
