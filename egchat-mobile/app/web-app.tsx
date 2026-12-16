// ══════════════════════════════════════════════════════════════════
// app/index.web.tsx — Entry point raíz SOLO para web de escritorio.
// En nativo sigue mandando app/index.tsx (redirect a welcome), así que
// este fichero es aditivo y no toca el flujo móvil.
// En navegador de escritorio (>768px) muestra la landing de EGCHAT y,
// tras autenticar, la app web de 3 columnas estilo WhatsApp Web.
// En navegador estrecho delega en el flujo nativo (/welcome).
// ══════════════════════════════════════════════════════════════════
import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  View, Text, TextInput, TouchableOpacity, ScrollView, Image, StyleSheet,
  Platform, ActivityIndicator, useWindowDimensions, Animated,
} from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { router } from 'expo-router';
import { authAPI, chatAPI, walletAPI } from '../src/api';
import { maxDigitos, nacionalLimpia, nacionalValida } from '../src/utils/phonePlan';
import { LIA_URI } from '../src/assets-web';

// ── Assets web ────────────────────────────────────────────────────
const ICON_URL = '/assets/assets/icon.35ba0eaec5a4f5ed12ca16fabeae451d.png';

// ── Paleta EGCHAT (escritorio) ────────────────────────────────────
const C = {
  primary:   '#00C853',
  primaryDk: '#00994A',
  bg:        '#0A0E1A',
  bgPanel:   '#101728',
  bgPanelDk: '#0D1422',
  bgHover:   '#18213A',
  text:      '#FFFFFF',
  textDim:   'rgba(255,255,255,0.55)',
  textFaint:  'rgba(255,255,255,0.35)',
  border:    'rgba(255,255,255,0.08)',
  own:       '#0B7A3C',
  danger:    '#ef4444',
};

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
  { code: '+233', flag: '🇬🇭', name: 'Ghana' },
  { code: '+234', flag: '🇳🇬', name: 'Nigeria' },
  { code: '+244', flag: '🇦🇴', name: 'Angola' },
  { code: '+254', flag: '🇰🇪', name: 'Kenia' },
  { code: '+27', flag: '🇿🇦', name: 'Sudáfrica' },
  { code: '+212', flag: '🇲🇦', name: 'Marruecos' },
  { code: '+34', flag: '🇪🇸', name: 'España' },
  { code: '+33', flag: '🇫🇷', name: 'Francia' },
  { code: '+44', flag: '🇬🇧', name: 'Reino Unido' },
  { code: '+1', flag: '🇺🇸', name: 'EE. UU.' },
  { code: '+49', flag: '🇩🇪', name: 'Alemania' },
  { code: '+39', flag: '🇮🇹', name: 'Italia' },
  { code: '+351', flag: '🇵🇹', name: 'Portugal' },
  { code: '+55', flag: '🇧🇷', name: 'Brasil' },
  { code: '+52', flag: '🇲🇽', name: 'México' },
  { code: '+57', flag: '🇨🇴', name: 'Colombia' },
  { code: '+54', flag: '🇦🇷', name: 'Argentina' },
  { code: '+58', flag: '🇻🇪', name: 'Venezuela' },
  { code: '+86', flag: '🇨🇳', name: 'China' },
];

// ── Helpers ───────────────────────────────────────────────────────
const initials = (name?: string | null) => {
  const parts = String(name || '').trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return 'E';
  return parts.slice(0, 2).map(p => p[0]!.toUpperCase()).join('');
};

const participantName = (p: any) =>
  p?.full_name || p?.users?.full_name || p?.user?.full_name || '';
const participantAvatar = (p: any) =>
  p?.avatar_url || p?.users?.avatar_url || p?.user?.avatar_url || '';

type ChatRow = {
  id: string;
  type: 'private' | 'group';
  name?: string;
  avatar_url?: string;
  participants: any[];
  last_message?: { text?: string; type?: string };
  unread_count?: number;
  updated_at?: string;
};

const chatDisplayName = (chat: ChatRow, currentUserId?: string) => {
  if (chat.type === 'group') return (chat.name || 'Grupo') as string;
  const other = (chat.participants || []).find(
    p => String(p.user_id) !== String(currentUserId),
  );
  return participantName(other) || 'Usuario EGCHAT';
};
const chatDisplayAvatar = (chat: ChatRow, currentUserId?: string) => {
  if (chat.type === 'group') return chat.avatar_url;
  const other = (chat.participants || []).find(
    p => String(p.user_id) !== String(currentUserId),
  );
  return participantAvatar(other);
};

const fmtTime = (iso?: string) => {
  if (!iso) return '';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  return d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
};

// ── Avatar ───────────────────────────────────────────────────────
function Avatar({ src, name, size = 44 }: { src?: string | null; name?: string | null; size?: number }) {
  const [broken, setBroken] = useState(false);
  const show = !!src && !broken;
  return (
    <View style={[wv.avatarWrap, { width: size, height: size, borderRadius: size / 2 }]}>
      {show ? (
        <Image source={{ uri: src as string }} style={{ width: size, height: size, borderRadius: size / 2 }}
          onError={() => setBroken(true)} />
      ) : (
        <Text style={{ color: '#fff', fontWeight: '700', fontSize: size * 0.36 }}>{initials(name)}</Text>
      )}
    </View>
  );
}

// ── Logo giratorio ────────────────────────────────────────────────
function LogoMark({ size = 44, spin = false }: { size?: number; spin?: boolean }) {
  if (Platform.OS === 'web') {
    return (
      <View style={{ width: size, height: size }}>
        {/* @ts-ignore */}
        <div style={{
          width: size, height: size, borderRadius: size * 0.22,
          background: 'linear-gradient(135deg,#00C853,#00994A)',
          display: 'flex', alignItems: 'center', justifyContent: 'center',
          animation: spin ? 'egchat-spin 8s linear infinite' : 'none',
          boxShadow: '0 0 24px rgba(0,200,83,0.4)',
        }}>
          <style>{`@keyframes egchat-spin { from { transform: rotate(0deg); } to { transform: rotate(360deg); } }`}</style>
          <span style={{ color:'#fff', fontWeight:900, fontSize: size*0.42, letterSpacing:1, fontFamily:'Arial Black,Arial' }}>EG</span>
        </div>
      </View>
    );
  }
  return (
    <LinearGradient
      colors={['#00C853', '#00994A']}
      start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }}
      style={{ width: size, height: size, borderRadius: size * 0.22, alignItems: 'center', justifyContent: 'center' }}
    >
      <Text style={{ color: '#fff', fontWeight: '900', fontSize: size * 0.42, letterSpacing: 1 }}>EG</Text>
    </LinearGradient>
  );
}

// ── Landing (no autenticado) ──────────────────────────────────────
function Landing({ onLogin, onRegister }: { onLogin: () => void; onRegister: () => void }) {
  return (
    <ScrollView style={wv.landingScroll} contentContainerStyle={wv.landingContent}>
      {/* Navbar */}
      <View style={wv.nav}>
        <View style={wv.navInner}>
          <View style={wv.row}>
            <LogoMark size={40} />
            <Text style={wv.navTitle}>EGCHAT</Text>
          </View>
          <TouchableOpacity onPress={onLogin} style={wv.navLoginBtn}>
            <Text style={wv.navLoginTxt}>Iniciar Sesión</Text>
          </TouchableOpacity>
        </View>
      </View>

      {/* Hero */}
      <LinearGradient
        colors={['#0A0E1A', '#071510', '#0A2A18']}
        start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }}
        style={wv.hero}
      >
        <LogoMark size={104} spin />
        <Text style={wv.heroTitle}>EGCHAT</Text>
        <Text style={wv.heroSub}>Tu plataforma de pagos y mensajes</Text>
        <View style={wv.heroCtas}>
          <TouchableOpacity style={wv.ctaPrimary} onPress={onLogin}>
            <Text style={wv.ctaPrimaryTxt}>Iniciar Sesión</Text>
          </TouchableOpacity>
          <TouchableOpacity style={wv.ctaGhost} onPress={onRegister}>
            <Text style={wv.ctaGhostTxt}>Registrarse</Text>
          </TouchableOpacity>
        </View>
      </LinearGradient>

      {/* Features */}
      <View style={wv.features}>
        <Text style={wv.featuresTitle}>Todo en una sola app</Text>
        <View style={wv.featureGrid}>
          <View style={wv.featureCard}>
            <View style={wv.featureIconWrap}>
              <View style={{ width: 48, height: 48, borderRadius: 14, backgroundColor: '#00C853', alignItems: 'center', justifyContent: 'center' }}>
                <Text style={{ fontSize: 26 }}>💬</Text>
              </View>
            </View>
            <Text style={wv.featureName}>Chats</Text>
            <Text style={wv.featureDesc}>
              Mensajes, fotos, audios, llamadas y grupos. Conversa con tus contactos desde el escritorio.
            </Text>
          </View>
          <View style={wv.featureCard}>
            <View style={wv.featureIconWrap}>
              <View style={{ width: 48, height: 48, borderRadius: 14, backgroundColor: '#00C853', alignItems: 'center', justifyContent: 'center' }}>
                <Text style={{ fontSize: 26 }}>💳</Text>
              </View>
            </View>
            <Text style={wv.featureName}>Pagos XAF</Text>
            <Text style={wv.featureDesc}>
              Monedero en francos CFA: envía y recibe dinero dentro del chat con tu PIN de pagos.
            </Text>
          </View>
          <View style={wv.featureCard}>
            {/* @ts-ignore */}
            <div dangerouslySetInnerHTML={{ __html: `<img src="${LIA_URI}" style="width:48px;height:48px;border-radius:24px;margin-bottom:12px;object-fit:cover;display:block" />` }} />
            <Text style={wv.featureName}>LIA IA</Text>
            <Text style={wv.featureDesc}>
              LIA, la asistente de EGCHAT, te ayuda con mensajes, pagos y consultas dentro de la app.
            </Text>
          </View>
        </View>
      </View>

      {/* Footer */}
      <View style={wv.footer}>
        <Text style={wv.footerTxt}>EGCHAT · Tu plataforma de pagos y mensajes</Text>
        <Text style={wv.footerDim}>© {new Date().getFullYear()} EGCHAT</Text>
      </View>
    </ScrollView>
  );
}

// ── Auth card (login / registro) ──────────────────────────────────
function AuthScreen({ mode, onDone, onCancel }: {
  mode: 'login' | 'register';
  onDone: (user: any) => void;
  onCancel: () => void;
}) {
  const isLogin = mode === 'login';
  const [prefix, setPrefix] = useState('+240');
  const [digits, setDigits] = useState('');
  const [password, setPassword] = useState('');
  const [fullName, setFullName] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  const submit = async () => {
    setError('');
    if (!isLogin && !String(fullName).trim()) { setError('Escribe tu nombre completo.'); return; }
    if (!nacionalValida(prefix, digits)) { setError('El número no tiene los dígitos correctos para ese país.'); return; }
    if (String(password).length < 4) { setError('La contraseña es demasiado corta.'); return; }
    setBusy(true);
    try {
      const phone = prefix + nacionalLimpia(prefix, digits);
      const res = isLogin
        ? await authAPI.login(phone, password)
        : await authAPI.register({ full_name: String(fullName).trim(), phone, password });
      if (!res?.token || !res?.user?.id) {
        setError('No se pudo completar la operación. Revisa tus datos.');
        setBusy(false);
        return;
      }
      onDone(res.user);
    } catch (e: any) {
      setError(String(e?.message || e || 'Error inesperado'));
      setBusy(false);
    }
  };

  return (
    <View style={wv.authRoot}>
      <View style={wv.authCard}>
        <View style={wv.authHead}>
          <LogoMark size={52} />
          <Text style={wv.authTitle}>{isLogin ? 'Inicia sesión en EGCHAT' : 'Crea tu cuenta EGCHAT'}</Text>
        </View>

        {!isLogin && (
          <>
            <Text style={wv.label}>Nombre completo</Text>
            <TextInput style={wv.input} placeholder="Tu nombre" placeholderTextColor={C.textFaint}
              value={fullName} onChangeText={v => { setFullName(v); setError(''); }} />
          </>
        )}

        <Text style={wv.label}>País</Text>
        {Platform.OS === 'web' ? (
          // @ts-ignore
          <select
            value={prefix}
            onChange={(e: any) => { setPrefix(e.target.value); setDigits(''); }}
            style={{
              width: '100%', padding: '12px 16px', borderRadius: 10, marginBottom: 12,
              background: '#18213A', color: '#fff', border: '1px solid rgba(255,255,255,0.12)',
              fontSize: 15, cursor: 'pointer', appearance: 'none',
              backgroundImage: `url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='12' height='8' viewBox='0 0 12 8'%3E%3Cpath d='M1 1l5 5 5-5' stroke='%2300C853' stroke-width='2' fill='none'/%3E%3C/svg%3E")`,
              backgroundRepeat: 'no-repeat', backgroundPosition: 'right 14px center',
            }}
          >
            {PREFIXES.map(p => (
              // @ts-ignore
              <option key={p.code} value={p.code}>{p.flag} {p.name} ({p.code})</option>
            ))}
          </select>
        ) : (
          <View style={wv.prefixWrap}>
            {PREFIXES.map(p => (
              <TouchableOpacity key={p.code} onPress={() => { setPrefix(p.code); setDigits(''); }}
                style={[wv.prefixChip, p.code === prefix && wv.prefixChipOn]}>
                <Text style={[wv.prefixTxt, p.code === prefix && wv.prefixTxtOn]}>{p.flag} {p.code}</Text>
              </TouchableOpacity>
            ))}
          </View>
        )}

        <Text style={wv.label}>Teléfono</Text>
        <View style={wv.phoneRow}>
          <View style={wv.phonePrefixBox}>
            <Text style={wv.phonePrefixTxt}>
              {(PREFIXES.find(p => p.code === prefix)?.flag || '') + ' ' + prefix}
            </Text>
          </View>
          <TextInput style={[wv.input, wv.phoneInput]} placeholder="Número sin prefijo"
            placeholderTextColor={C.textFaint} keyboardType="phone-pad"
            value={digits} maxLength={maxDigitos(prefix)}
            onChangeText={v => { setDigits(nacionalLimpia(prefix, v).slice(0, maxDigitos(prefix))); setError(''); }} />
        </View>

        <Text style={wv.label}>Contraseña</Text>
        <TextInput style={wv.input} placeholder="Tu contraseña" placeholderTextColor={C.textFaint}
          secureTextEntry value={password} onChangeText={v => { setPassword(v); setError(''); }} />

        {!!error && <Text style={wv.errorTxt}>{error}</Text>}

        <TouchableOpacity style={[wv.ctaPrimary, busy && { opacity: 0.6 }]} disabled={busy} onPress={submit}>
          {busy
            ? <ActivityIndicator color="#fff" />
            : <Text style={wv.ctaPrimaryTxt}>{isLogin ? 'Entrar' : 'Crear cuenta'}</Text>}
        </TouchableOpacity>

        <TouchableOpacity onPress={onCancel} style={wv.linkBtn}>
          <Text style={wv.linkTxt}>← Volver al inicio</Text>
        </TouchableOpacity>
      </View>
    </View>
  );
}

// ── Columna izquierda: lista de chats ─────────────────────────────
function ChatListColumn({ chats, currentUserId, activeChatId, onSelect, search, onSearch }: {
  chats: ChatRow[];
  currentUserId?: string;
  activeChatId?: string | null;
  onSelect: (id: string) => void;
  search: string;
  onSearch: (q: string) => void;
}) {
  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return chats;
    return chats.filter(c =>
      chatDisplayName(c, currentUserId).toLowerCase().includes(q)
      || String(c.last_message?.text || '').toLowerCase().includes(q));
  }, [chats, search, currentUserId]);

  return (
    <View style={wv.colChats}>
      <View style={wv.colHead}>
        <Text style={wv.colHeadTitle}>Chats</Text>
        <Text style={wv.colHeadCount}>{chats.length}</Text>
      </View>
      <View style={wv.searchBox}>
        <Text style={wv.searchIcon}>🔍</Text>
        <TextInput style={wv.searchInput} placeholder="Buscar chat o mensaje" placeholderTextColor={C.textFaint}
          value={search} onChangeText={onSearch} />
      </View>
      <ScrollView style={wv.chatListScroll} contentContainerStyle={wv.chatListContent}>
        {filtered.length === 0 && (
          <Text style={wv.emptyTxt}>Sin chats todavía.</Text>
        )}
        {filtered.map(chat => {
          const name = chatDisplayName(chat, currentUserId);
          const last = chat.last_message?.text
            || (chat.last_message?.type === 'image' ? '📷 Foto'
              : chat.last_message?.type === 'audio' ? '🎤 Audio' : '');
          const unread = chat.unread_count || 0;
          const active = chat.id === activeChatId;
          return (
            <TouchableOpacity key={chat.id} onPress={() => onSelect(chat.id)}
              style={[wv.chatItem, active && wv.chatItemActive]}>
              <Avatar src={chatDisplayAvatar(chat, currentUserId)} name={name} size={46} />
              <View style={wv.chatItemBody}>
                <View style={wv.chatItemTop}>
                  <Text style={wv.chatItemName} numberOfLines={1}>{name}</Text>
                  <Text style={wv.chatItemTime}>{fmtTime(chat.updated_at)}</Text>
                </View>
                <View style={wv.chatItemBottom}>
                  <Text style={[wv.chatItemPreview, unread > 0 && { color: C.text }]} numberOfLines={1}>
                    {last || 'Sin mensajes'}
                  </Text>
                  {unread > 0 && (
                    <View style={wv.unreadBadge}>
                      <Text style={wv.unreadBadgeTxt}>{unread > 99 ? '99+' : unread}</Text>
                    </View>
                  )}
                </View>
              </View>
            </TouchableOpacity>
          );
        })}
      </ScrollView>
    </View>
  );
}

// ── Columna central: conversación ─────────────────────────────────
function ConversationColumn({ chat, currentUserId, messages, busy, onSend }: {
  chat: ChatRow | null;
  currentUserId?: string;
  messages: any[];
  busy: boolean;
  onSend: (text: string) => void;
}) {
  const [draft, setDraft] = useState('');
  const scrollRef = useRef<ScrollView>(null);

  useEffect(() => {
    setDraft('');
  }, [chat?.id]);

  useEffect(() => {
    // Bajar al final cuando llegan mensajes nuevos
    const t = setTimeout(() => {
      scrollRef.current?.scrollToEnd?.({ animated: false });
    }, 60);
    return () => clearTimeout(t);
  }, [messages.length, chat?.id]);

  if (!chat) {
    return (
      <View style={wv.colTalkPlaceholder}>
        <LogoMark size={64} />
        <Text style={wv.placeholderTitle}>Selecciona un chat</Text>
        <Text style={wv.placeholderSub}>
          Elige una conversación de la izquierda para leerla y responder aquí.
        </Text>
      </View>
    );
  }

  const name = chatDisplayName(chat, currentUserId);

  const send = () => {
    const text = draft.trim();
    if (!text) return;
    setDraft('');
    onSend(text);
  };

  return (
    <View style={wv.colTalk}>
      <View style={wv.talkHead}>
        <Avatar src={chatDisplayAvatar(chat, currentUserId)} name={name} size={40} />
        <View style={{ flex: 1, marginLeft: 12 }}>
          <Text style={wv.talkHeadName} numberOfLines={1}>{name}</Text>
          <Text style={wv.talkHeadSub}>
            {chat.type === 'group'
              ? `Grupo · ${(chat.participants || []).length} participantes`
              : 'Conversación privada'}
          </Text>
        </View>
      </View>

      <ScrollView ref={scrollRef} style={wv.msgScroll} contentContainerStyle={wv.msgContent}>
        {busy && messages.length === 0 && <ActivityIndicator color={C.primary} />}
        {messages.map(m => {
          const own = String(m.sender_id) === String(currentUserId);
          const who = own ? '' : (m.sender?.full_name || '');
          return (
            <View key={m.id} style={[wv.bubbleRow, own ? wv.bubbleRowOwn : wv.bubbleRowOther]}>
              <View style={[wv.bubble, own ? wv.bubbleOwn : wv.bubbleOther]}>
                {!own && chat.type === 'group' && !!who && (
                  <Text style={wv.bubbleWho} numberOfLines={1}>{who}</Text>
                )}
                <Text style={wv.bubbleTxt}>{m.text || ''}</Text>
                <Text style={wv.bubbleTime}>{fmtTime(m.created_at)}</Text>
              </View>
            </View>
          );
        })}
        {messages.length === 0 && !busy && (
          <Text style={wv.emptyTxt}>Aún no hay mensajes en este chat.</Text>
        )}
      </ScrollView>

      <View style={wv.composer}>
        <TextInput style={wv.composerInput} placeholder="Escribe un mensaje…" placeholderTextColor={C.textFaint}
          value={draft} onChangeText={setDraft} onSubmitEditing={send} />
        <TouchableOpacity style={wv.sendBtn} onPress={send}>
          <Text style={wv.sendTxt}>➤</Text>
        </TouchableOpacity>
      </View>
    </View>
  );
}

// ── Columna derecha: info del chat + perfil propio ────────────────
function InfoColumn({ chat, currentUserId, user, balance }: {
  chat: ChatRow | null;
  currentUserId?: string;
  user: any;
  balance: number | null;
}) {
  const name = chat ? chatDisplayName(chat, currentUserId) : '';
  return (
    <View style={wv.colInfo}>
      {chat ? (
        <>
          <View style={wv.infoCard}>
            <Text style={wv.infoTitle}>Información del chat</Text>
            <View style={wv.infoCenter}>
              <Avatar src={chatDisplayAvatar(chat, currentUserId)} name={name} size={72} />
              <Text style={wv.infoName}>{name}</Text>
              <Text style={wv.infoSub}>
                {chat.type === 'group' ? 'Grupo' : 'Conversación privada'}
              </Text>
            </View>
            <Text style={wv.infoLabel}>Participantes</Text>
            {(chat.participants || []).map(p => (
              <View key={p.user_id || p.full_name} style={wv.partRow}>
                <Avatar src={participantAvatar(p)} name={participantName(p)} size={30} />
                <Text style={wv.partName} numberOfLines={1}>{participantName(p) || 'Usuario'}</Text>
              </View>
            ))}
          </View>
        </>
      ) : (
        <View style={wv.infoCard}>
          <Text style={wv.infoTitle}>Información</Text>
          <Text style={wv.infoSub}>Selecciona un chat para ver sus datos.</Text>
        </View>
      )}

      <View style={wv.infoCard}>
        <Text style={wv.infoTitle}>Mi perfil</Text>
        <View style={wv.infoCenter}>
          <Avatar src={user?.avatar_url} name={user?.full_name} size={72} />
          <Text style={wv.infoName}>{user?.full_name || 'Usuario EGCHAT'}</Text>
          <Text style={wv.infoSub}>{user?.phone || ''}</Text>
        </View>
        <Text style={wv.infoLabel}>Monedero</Text>
        <Text style={wv.balanceTxt}>
          {balance == null ? '—' : `${Number(balance).toLocaleString()} XAF`}
        </Text>
      </View>
    </View>
  );
}

// ── App web autenticada (3 columnas) ──────────────────────────────
function WebApp({ user, onLogout }: { user: any; onLogout: () => void }) {
  const [chats, setChats] = useState<ChatRow[]>([]);
  const [activeChatId, setActiveChatId] = useState<string | null>(null);
  const [messages, setMessages] = useState<any[]>([]);
  const [search, setSearch] = useState('');
  const [loadingChats, setLoadingChats] = useState(true);
  const [loadingMsgs, setLoadingMsgs] = useState(false);
  const [balance, setBalance] = useState<number | null>(null);

  const uid = user?.id;

  const refreshChats = useCallback(async () => {
    try {
      const list = await chatAPI.getChats();
      setChats(Array.isArray(list) ? (list as ChatRow[]) : []);
    } catch { /* silencioso — el siguiente ciclo reintenta */ }
    finally { setLoadingChats(false); }
  }, []);

  const refreshMessages = useCallback(async (chatId: string) => {
    setLoadingMsgs(true);
    try {
      const msgs = await chatAPI.getMessages(chatId, 1, 50);
      setMessages(Array.isArray(msgs) ? msgs : []);
    } catch { /* silencioso */ }
    finally { setLoadingMsgs(false); }
  }, []);

  useEffect(() => {
    refreshChats();
    walletAPI.getBalance().then(r => setBalance(r?.balance ?? null)).catch(() => {});
    const iv = setInterval(refreshChats, 7000);
    return () => clearInterval(iv);
  }, [refreshChats]);

  useEffect(() => {
    if (!activeChatId) { setMessages([]); return; }
    refreshMessages(activeChatId);
    const iv = setInterval(() => refreshMessages(activeChatId), 4000);
    return () => clearInterval(iv);
  }, [activeChatId, refreshMessages]);

  const activeChat = useMemo(
    () => chats.find(c => c.id === activeChatId) || null,
    [chats, activeChatId],
  );

  const send = async (text: string) => {
    if (!activeChatId) return;
    try {
      await chatAPI.sendMessage(activeChatId, { text });
      await refreshMessages(activeChatId);
      refreshChats();
    } catch { /* silencioso — el ciclo reintenta */ }
  };

  return (
    <View style={wv.appRoot}>
      {/* Barra superior */}
      <View style={wv.appBar}>
        <View style={wv.row}>
          <LogoMark size={34} />
          <Text style={wv.appBarTitle}>EGCHAT Web</Text>
        </View>
        <View style={wv.appBarRight}>
          <View style={wv.balanceChip}>
            <Text style={wv.balanceChipTxt}>
              {balance == null ? '…' : `${Number(balance).toLocaleString()} XAF`}
            </Text>
          </View>
          <View style={wv.row}>
            <Avatar src={user?.avatar_url} name={user?.full_name} size={32} />
            <Text style={wv.appBarUser} numberOfLines={1}>
              {user?.full_name || 'Usuario'}
            </Text>
          </View>
          <TouchableOpacity style={wv.logoutBtn} onPress={onLogout}>
            <Text style={wv.logoutTxt}>Salir</Text>
          </TouchableOpacity>
        </View>
      </View>

      {/* 3 columnas */}
      <View style={wv.columns}>
        <View style={loadingChats ? wv.colChatsLoading : undefined}>
          {loadingChats && chats.length === 0
            ? <ActivityIndicator color={C.primary} style={wv.centerFill} />
            : (
              <ChatListColumn chats={chats} currentUserId={uid} activeChatId={activeChatId}
                onSelect={setActiveChatId} search={search} onSearch={setSearch} />
            )}
        </View>
        <ConversationColumn chat={activeChat} currentUserId={uid} messages={messages}
          busy={loadingMsgs} onSend={send} />
        <InfoColumn chat={activeChat} currentUserId={uid} user={user} balance={balance} />
      </View>
    </View>
  );
}

// ── Entry point web ───────────────────────────────────────────────
export default function WebIndexScreen() {
  const { width } = useWindowDimensions();
  const [phase, setPhase] = useState<'boot' | 'landing' | 'login' | 'register' | 'app'>('boot');
  const [user, setUser] = useState<any>(null);

  const isDesktopWeb = Platform.OS === 'web' && width > 768;

  // Navegador estrecho → flujo nativo normal (mobile web)
  useEffect(() => {
    if (Platform.OS !== 'web') return;
    if (width > 0 && width <= 768) {
      const t = setTimeout(() => router.replace('/welcome' as any), 0);
      return () => clearTimeout(t);
    }
  }, [width]);

  // Arranque: ¿hay sesión?
  useEffect(() => {
    if (!isDesktopWeb || phase !== 'boot') return;
    let alive = true;
    (async () => {
      try {
        const authed = await authAPI.isAuthenticated();
        if (!authed) { if (alive) setPhase('landing'); return; }
        const me = await authAPI.me().catch(() => null);
        if (me?.id) { if (alive) { setUser(me); setPhase('app'); } }
        else { if (alive) setPhase('landing'); }
      } catch {
        if (alive) setPhase('landing');
      }
    })();
    return () => { alive = false; };
  }, [isDesktopWeb, phase]);

  const logout = async () => {
    await authAPI.logout().catch(() => {});
    setUser(null);
    setPhase('landing');
  };

  if (phase === 'boot') {
    return (
      <View style={wv.bootRoot}>
        <LinearGradient colors={['#0A0E1A', '#0A2A18']} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }}
          style={StyleSheet.absoluteFill} />
        <ActivityIndicator color={C.primary} />
      </View>
    );
  }

  if (phase === 'app' && user) {
    return <WebApp user={user} onLogout={logout} />;
  }

  if (phase === 'login' || phase === 'register') {
    return (
      <AuthScreen
        mode={phase}
        onDone={(u) => { setUser(u); setPhase('app'); }}
        onCancel={() => setPhase('landing')}
      />
    );
  }

  return (
    <Landing
      onLogin={() => setPhase('login')}
      onRegister={() => setPhase('register')}
    />
  );
}

// ── Estilos ───────────────────────────────────────────────────────
const wv = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: 10 },

  avatarWrap: {
    backgroundColor: '#1E2A44', alignItems: 'center', justifyContent: 'center',
    overflow: 'hidden',
  },

  logoMark: { alignItems: 'center', justifyContent: 'center' },

  // Landing
  landingScroll: { flex: 1, backgroundColor: C.bg },
  landingContent: { minHeight: '100%' as any },
  nav: { borderBottomWidth: 1, borderBottomColor: C.border, backgroundColor: 'rgba(10,14,26,0.9)' },
  navInner: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between',
    maxWidth: 1120, width: '100%', alignSelf: 'center',
    paddingHorizontal: 24, paddingVertical: 14,
  },
  navTitle: { color: C.text, fontSize: 20, fontWeight: '800', letterSpacing: 1 },
  navLoginBtn: {
    backgroundColor: C.primary, borderRadius: 10, paddingHorizontal: 18, paddingVertical: 10,
  },
  navLoginTxt: { color: '#04140A', fontWeight: '700' },

  hero: { alignItems: 'center', paddingVertical: 72, paddingHorizontal: 24, gap: 14 },
  heroTitle: { color: C.text, fontSize: 48, fontWeight: '900', letterSpacing: 2, marginTop: 12 },
  heroSub: { color: C.textDim, fontSize: 18 },
  heroCtas: { flexDirection: 'row', gap: 14, marginTop: 22 },
  ctaPrimary: {
    backgroundColor: C.primary, borderRadius: 12, paddingHorizontal: 28, paddingVertical: 13,
    alignItems: 'center', justifyContent: 'center', minWidth: 180,
  },
  ctaPrimaryTxt: { color: '#04140A', fontWeight: '800', fontSize: 15 },
  ctaGhost: {
    borderRadius: 12, paddingHorizontal: 28, paddingVertical: 13,
    borderWidth: 1.5, borderColor: C.primary, alignItems: 'center', justifyContent: 'center',
    minWidth: 180,
  },
  ctaGhostTxt: { color: C.primary, fontWeight: '700', fontSize: 15 },

  features: { maxWidth: 1120, width: '100%', alignSelf: 'center', paddingVertical: 56, paddingHorizontal: 24 },
  featuresTitle: { color: C.text, fontSize: 26, fontWeight: '800', textAlign: 'center', marginBottom: 28 },
  featureGrid: { flexDirection: 'row', gap: 20, justifyContent: 'center', flexWrap: 'wrap' as any },
  featureCard: {
    flex: 1, minWidth: 260, maxWidth: 360, backgroundColor: C.bgPanel,
    borderRadius: 16, borderWidth: 1, borderColor: C.border, padding: 24, gap: 8,
  },
  featureIcon: { fontSize: 32 },
  featureName: { color: C.text, fontSize: 18, fontWeight: '700' },
  featureDesc: { color: C.textDim, fontSize: 14, lineHeight: 20 },

  footer: { paddingVertical: 28, alignItems: 'center', gap: 4, borderTopWidth: 1, borderTopColor: C.border },
  footerTxt: { color: C.textDim, fontSize: 13 },
  footerDim: { color: C.textFaint, fontSize: 12 },

  // Auth
  authRoot: { flex: 1, backgroundColor: C.bg, alignItems: 'center', justifyContent: 'center', padding: 24 },
  authCard: {
    width: 460, maxWidth: '100%', backgroundColor: C.bgPanel, borderRadius: 18,
    borderWidth: 1, borderColor: C.border, padding: 32, gap: 6,
  },
  authHead: { flexDirection: 'row', alignItems: 'center', gap: 14, marginBottom: 18 },
  authTitle: { color: C.text, fontSize: 20, fontWeight: '800', flex: 1 },
  label: { color: C.textDim, fontSize: 12, marginTop: 10, marginBottom: 4, textTransform: 'uppercase', letterSpacing: 0.5 },
  input: {
    backgroundColor: C.bgPanelDk, borderRadius: 10, borderWidth: 1, borderColor: C.border,
    paddingHorizontal: 14, paddingVertical: 11, color: C.text, fontSize: 15, outlineColor: C.primary,
  },
  prefixWrap: { flexDirection: 'row', flexWrap: 'wrap' as any, gap: 6 },
  prefixChip: {
    paddingHorizontal: 10, paddingVertical: 6, borderRadius: 8,
    backgroundColor: C.bgPanelDk, borderWidth: 1, borderColor: C.border,
  },
  prefixChipOn: { backgroundColor: C.primary, borderColor: C.primary },
  prefixTxt: { color: C.textDim, fontSize: 13 },
  prefixTxtOn: { color: '#04140A', fontWeight: '700' },
  phoneRow: { flexDirection: 'row', gap: 8, alignItems: 'stretch' },
  phonePrefixBox: {
    backgroundColor: C.bgHover, borderRadius: 10, borderWidth: 1, borderColor: C.border,
    paddingHorizontal: 14, justifyContent: 'center',
  },
  phonePrefixTxt: { color: C.text, fontWeight: '700', fontSize: 15 },
  phoneInput: { flex: 1 },
  errorTxt: { color: '#ff8080', fontSize: 13, marginTop: 8 },
  linkBtn: { alignItems: 'center', marginTop: 16 },
  linkTxt: { color: C.primary, fontSize: 13, fontWeight: '600' },

  // App shell
  appRoot: { flex: 1, backgroundColor: C.bg },
  appBar: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between',
    paddingHorizontal: 20, paddingVertical: 10, borderBottomWidth: 1, borderBottomColor: C.border,
    backgroundColor: C.bgPanelDk,
  },
  appBarTitle: { color: C.text, fontSize: 16, fontWeight: '800', letterSpacing: 0.5 },
  appBarRight: { flexDirection: 'row', alignItems: 'center', gap: 16 },
  balanceChip: {
    backgroundColor: 'rgba(0,200,83,0.12)', borderRadius: 999, paddingHorizontal: 14, paddingVertical: 6,
    borderWidth: 1, borderColor: 'rgba(0,200,83,0.4)',
  },
  balanceChipTxt: { color: C.primary, fontWeight: '700', fontSize: 13 },
  appBarUser: { color: C.text, fontSize: 14, maxWidth: 180 },
  logoutBtn: { paddingHorizontal: 12, paddingVertical: 6, borderRadius: 8, backgroundColor: C.bgHover },
  logoutTxt: { color: '#ff8080', fontWeight: '700', fontSize: 13 },

  columns: { flex: 1, flexDirection: 'row' },

  colChats: {
    width: 330, borderRightWidth: 1, borderRightColor: C.border, backgroundColor: C.bgPanelDk,
    flexShrink: 0,
  },
  colChatsLoading: { width: 330 },
  centerFill: { marginTop: 40 },
  colHead: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between',
    paddingHorizontal: 18, paddingTop: 16, paddingBottom: 8,
  },
  colHeadTitle: { color: C.text, fontSize: 17, fontWeight: '800' },
  colHeadCount: { color: C.textFaint, fontSize: 12 },
  searchBox: {
    flexDirection: 'row', alignItems: 'center', gap: 8, marginHorizontal: 14, marginBottom: 8,
    backgroundColor: C.bgPanel, borderRadius: 10, borderWidth: 1, borderColor: C.border,
    paddingHorizontal: 12,
  },
  searchIcon: { fontSize: 13, opacity: 0.6 },
  searchInput: { flex: 1, color: C.text, fontSize: 14, paddingVertical: 9 },
  chatListScroll: { flex: 1 },
  chatListContent: { paddingBottom: 16, gap: 2 },
  chatItem: {
    flexDirection: 'row', gap: 12, paddingHorizontal: 14, paddingVertical: 10,
    alignItems: 'center', borderRadius: 12, marginHorizontal: 6,
  },
  chatItemActive: { backgroundColor: C.bgHover },
  chatItemBody: { flex: 1, gap: 2 },
  chatItemTop: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 },
  chatItemName: { color: C.text, fontSize: 15, fontWeight: '700', flex: 1 },
  chatItemTime: { color: C.textFaint, fontSize: 11 },
  chatItemBottom: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 },
  chatItemPreview: { color: C.textDim, fontSize: 13, flex: 1 },
  unreadBadge: {
    backgroundColor: C.primary, borderRadius: 999, minWidth: 22, paddingHorizontal: 6,
    paddingVertical: 2, alignItems: 'center',
  },
  unreadBadgeTxt: { color: '#04140A', fontSize: 11, fontWeight: '800' },

  colTalk: { flex: 1, backgroundColor: C.bg },
  colTalkPlaceholder: {
    flex: 1, alignItems: 'center', justifyContent: 'center', gap: 10, padding: 32,
  },
  placeholderTitle: { color: C.text, fontSize: 18, fontWeight: '700', marginTop: 10 },
  placeholderSub: { color: C.textDim, fontSize: 14, textAlign: 'center', maxWidth: 380 },
  talkHead: {
    flexDirection: 'row', alignItems: 'center', paddingHorizontal: 18, paddingVertical: 10,
    borderBottomWidth: 1, borderBottomColor: C.border, backgroundColor: C.bgPanelDk,
  },
  talkHeadName: { color: C.text, fontSize: 15, fontWeight: '700' },
  talkHeadSub: { color: C.textFaint, fontSize: 12 },
  msgScroll: { flex: 1 },
  msgContent: { padding: 18, gap: 10 },
  bubbleRow: { flexDirection: 'row' },
  bubbleRowOwn: { justifyContent: 'flex-end' },
  bubbleRowOther: { justifyContent: 'flex-start' },
  bubble: {
    maxWidth: 520, borderRadius: 14, paddingHorizontal: 14, paddingVertical: 9, gap: 3,
  },
  bubbleOwn: { backgroundColor: C.own },
  bubbleOther: { backgroundColor: '#1B2540' },
  bubbleWho: { color: C.primary, fontSize: 12, fontWeight: '700' },
  bubbleTxt: { color: C.text, fontSize: 14, lineHeight: 20 },
  bubbleTime: { color: 'rgba(255,255,255,0.45)', fontSize: 10, alignSelf: 'flex-end' },
  composer: {
    flexDirection: 'row', gap: 10, paddingHorizontal: 16, paddingVertical: 12,
    borderTopWidth: 1, borderTopColor: C.border, backgroundColor: C.bgPanelDk, alignItems: 'center',
  },
  composerInput: {
    flex: 1, backgroundColor: C.bgPanel, color: C.text, fontSize: 14, borderRadius: 12,
    borderWidth: 1, borderColor: C.border, paddingHorizontal: 14, paddingVertical: 11,
    outlineColor: C.primary,
  },
  sendBtn: {
    backgroundColor: C.primary, borderRadius: 12, width: 44, height: 44,
    alignItems: 'center', justifyContent: 'center',
  },
  sendTxt: { color: '#04140A', fontSize: 17 },

  colInfo: {
    width: 280, borderLeftWidth: 1, borderLeftColor: C.border, backgroundColor: C.bgPanelDk,
    padding: 16, gap: 14, flexShrink: 0,
  },
  infoCard: {
    backgroundColor: C.bgPanel, borderRadius: 14, borderWidth: 1, borderColor: C.border,
    padding: 16, gap: 10,
  },
  infoTitle: { color: C.textDim, fontSize: 11, textTransform: 'uppercase', letterSpacing: 1 },
  infoCenter: { alignItems: 'center', gap: 6 },
  infoName: { color: C.text, fontSize: 16, fontWeight: '700', textAlign: 'center' },
  infoSub: { color: C.textDim, fontSize: 12, textAlign: 'center' },
  infoLabel: { color: C.textFaint, fontSize: 10, textTransform: 'uppercase', letterSpacing: 0.6 },
  partRow: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  partName: { color: C.textDim, fontSize: 13, flex: 1 },
  balanceTxt: { color: C.primary, fontSize: 18, fontWeight: '800' },

  emptyTxt: { color: C.textFaint, fontSize: 13, textAlign: 'center', marginTop: 20 },

  bootRoot: { flex: 1, alignItems: 'center', justifyContent: 'center', backgroundColor: C.bg },
});
