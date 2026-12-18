// ══════════════════════════════════════════════════════════════════
// app/web-app.tsx — App web de escritorio de EGCHAT
// 3 columnas: lista de chats | conversación | info/perfil
// ══════════════════════════════════════════════════════════════════
import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  View, Text, TextInput, TouchableOpacity, ScrollView, Image,
  StyleSheet, Platform, ActivityIndicator, useWindowDimensions,
} from 'react-native';
import { router } from 'expo-router';
import { authAPI, chatAPI, walletAPI } from '../src/api';
import { maxDigitos, nacionalLimpia, nacionalValida } from '../src/utils/phonePlan';

// ── Paleta ────────────────────────────────────────────────────────
const C = {
  primary:    '#00C853',
  primaryDk:  '#009640',
  bg:         '#0A0E1A',
  bgPanel:    '#101728',
  bgCard:     '#141C30',
  bgHover:    '#1A2540',
  bgActive:   '#1E2D4A',
  text:       '#FFFFFF',
  textDim:    'rgba(255,255,255,0.6)',
  textFaint:  'rgba(255,255,255,0.3)',
  border:     'rgba(255,255,255,0.08)',
  borderFocus:'rgba(0,200,83,0.5)',
  own:        '#0A5C30',
  ownBorder:  '#0D7A3E',
  other:      '#1B2540',
  danger:     '#ef4444',
  teal:       '#00C8A0',
  blue:       '#0099C8',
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
  { code: '+234', flag: '🇳🇬', name: 'Nigeria' },
  { code: '+244', flag: '🇦🇴', name: 'Angola' },
  { code: '+254', flag: '🇰🇪', name: 'Kenia' },
  { code: '+27',  flag: '🇿🇦', name: 'Sudáfrica' },
  { code: '+212', flag: '🇲🇦', name: 'Marruecos' },
  { code: '+34',  flag: '🇪🇸', name: 'España' },
  { code: '+33',  flag: '🇫🇷', name: 'Francia' },
  { code: '+44',  flag: '🇬🇧', name: 'Reino Unido' },
  { code: '+1',   flag: '🇺🇸', name: 'EE. UU.' },
  { code: '+49',  flag: '🇩🇪', name: 'Alemania' },
  { code: '+39',  flag: '🇮🇹', name: 'Italia' },
  { code: '+351', flag: '🇵🇹', name: 'Portugal' },
  { code: '+55',  flag: '🇧🇷', name: 'Brasil' },
  { code: '+52',  flag: '🇲🇽', name: 'México' },
  { code: '+57',  flag: '🇨🇴', name: 'Colombia' },
  { code: '+54',  flag: '🇦🇷', name: 'Argentina' },
  { code: '+86',  flag: '🇨🇳', name: 'China' },
];

// ── Helpers ───────────────────────────────────────────────────────
const initials = (name?: string | null) => {
  const parts = String(name || '').trim().split(/\s+/).filter(Boolean);
  if (!parts.length) return '?';
  return parts.slice(0, 2).map(p => p[0]!.toUpperCase()).join('');
};

const fmtTime = (iso?: string) => {
  if (!iso) return '';
  const d = new Date(iso);
  if (isNaN(d.getTime())) return '';
  const now = new Date();
  const diff = now.getTime() - d.getTime();
  if (diff < 86400000 && d.getDate() === now.getDate()) {
    return d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
  }
  return d.toLocaleDateString([], { day: '2-digit', month: '2-digit' });
};

const participantOf = (p: any) => ({
  name: p?.full_name || p?.users?.full_name || p?.user?.full_name || '',
  avatar: p?.avatar_url || p?.users?.avatar_url || p?.user?.avatar_url || '',
  id: p?.user_id || p?.users?.id || p?.user?.id || '',
});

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

const chatName = (c: ChatRow, uid?: string) => {
  if (c.type === 'group') return c.name || 'Grupo';
  const other = (c.participants || []).find(p => participantOf(p).id !== uid);
  return participantOf(other).name || 'Usuario EGChat';
};
const chatAvatar = (c: ChatRow, uid?: string) => {
  if (c.type === 'group') return c.avatar_url;
  const other = (c.participants || []).find(p => participantOf(p).id !== uid);
  return participantOf(other).avatar;
};

// ── Avatar ───────────────────────────────────────────────────────
function Ava({ src, name, size = 44 }: { src?: string | null; name?: string | null; size?: number }) {
  const [err, setErr] = useState(false);
  const color = useMemo(() => {
    const colors = ['#2563eb','#7c3aed','#db2777','#059669','#d97706','#0891b2'];
    let h = 0;
    for (const c of String(name||'')) h = (h * 31 + c.charCodeAt(0)) & 0xffff;
    return colors[h % colors.length];
  }, [name]);

  return (
    <View style={{ width: size, height: size, borderRadius: size / 2, backgroundColor: color,
      alignItems: 'center', justifyContent: 'center', overflow: 'hidden' }}>
      {src && !err
        ? <Image source={{ uri: src }} style={{ width: size, height: size, borderRadius: size / 2 }}
            onError={() => setErr(true)} />
        : <Text style={{ color: '#fff', fontWeight: '800', fontSize: size * 0.36 }}>{initials(name)}</Text>
      }
    </View>
  );
}

// ── Logo ──────────────────────────────────────────────────────────
function EGLogo({ size = 36 }: { size?: number }) {
  if (Platform.OS === 'web') {
    return (
      <View style={{ width: size, height: size }}>
        {/* @ts-ignore */}
        <img src="/egchat-logo.png?v=3" alt="EGChat"
          style={{ width: size, height: size, borderRadius: size / 2, objectFit: 'cover' }} />
      </View>
    );
  }
  return (
    <View style={{ width: size, height: size, borderRadius: size / 2,
      backgroundColor: C.primary, alignItems: 'center', justifyContent: 'center' }}>
      <Text style={{ color: '#fff', fontWeight: '900', fontSize: size * 0.4 }}>EG</Text>
    </View>
  );
}

// ── AuthScreen ────────────────────────────────────────────────────
function AuthScreen({ onDone }: { onDone: (user: any) => void }) {
  const [prefix, setPrefix] = useState('+240');
  const [digits, setDigits] = useState('');
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  const submit = async () => {
    setError('');
    if (!nacionalValida(prefix, digits)) { setError('Número incorrecto para ese país.'); return; }
    if (password.length < 4) { setError('Contraseña demasiado corta.'); return; }
    setBusy(true);
    try {
      const phone = prefix + nacionalLimpia(prefix, digits);
      const res = await authAPI.login(phone, password);
      if (!res?.token || !res?.user?.id) {
        setError('Credenciales incorrectas. Comprueba el número y la contraseña.');
        setBusy(false);
        return;
      }
      onDone(res.user);
    } catch (e: any) {
      setError(String(e?.message || 'Error de conexión. Intenta de nuevo.'));
      setBusy(false);
    }
  };

  return (
    <View style={s.authRoot}>
      {/* bg */}
      {Platform.OS === 'web' && (
        // @ts-ignore
        <div style={{
          position: 'fixed', inset: 0, zIndex: 0,
          background: 'linear-gradient(145deg,#050810 0%,#001a2e 50%,#002244 100%)',
        }} />
      )}
      <View style={s.authCard}>
        <View style={s.authHead}>
          {/* @ts-ignore */}
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center',
            animation: 'spin 10s linear infinite', width: 60, height: 60 }}>
            {/* @ts-ignore */}
            <style>{`@keyframes spin{from{transform:rotate(0)}to{transform:rotate(360deg)}}`}</style>
            {/* @ts-ignore */}
            <img src="/egchat-logo.png?v=3" style={{ width: 60, height: 60, borderRadius: 30, objectFit: 'cover' }} />
          </div>
          <Text style={s.authTitle}>Iniciar sesión en EGChat</Text>
        </View>

        <Text style={s.label}>País</Text>
        {Platform.OS === 'web' ? (
          // @ts-ignore
          <select value={prefix} onChange={(e: any) => { setPrefix(e.target.value); setDigits(''); setError(''); }}
            style={{ width: '100%', padding: '12px 16px', borderRadius: 10, marginBottom: 4,
              background: '#141C30', color: '#fff', border: '1px solid rgba(255,255,255,0.1)',
              fontSize: 15, cursor: 'pointer', outline: 'none' }}>
            {PREFIXES.map(p => (
              // @ts-ignore
              <option key={p.code} value={p.code}>{p.flag} {p.name} ({p.code})</option>
            ))}
          </select>
        ) : (
          <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginBottom: 8 }}>
            {PREFIXES.slice(0, 8).map(p => (
              <TouchableOpacity key={p.code} onPress={() => { setPrefix(p.code); setDigits(''); }}
                style={[s.chip, p.code === prefix && s.chipOn]}>
                <Text style={[s.chipTxt, p.code === prefix && s.chipTxtOn]}>{p.flag} {p.code}</Text>
              </TouchableOpacity>
            ))}
          </ScrollView>
        )}

        <Text style={s.label}>Número de teléfono</Text>
        <View style={s.phoneRow}>
          <View style={s.phonePfx}>
            <Text style={{ color: C.text, fontWeight: '700', fontSize: 14 }}>
              {PREFIXES.find(p => p.code === prefix)?.flag} {prefix}
            </Text>
          </View>
          <TextInput style={[s.input, { flex: 1 }]} placeholder="Número sin prefijo"
            placeholderTextColor={C.textFaint} keyboardType="phone-pad"
            value={digits} maxLength={maxDigitos(prefix)}
            onChangeText={v => { setDigits(nacionalLimpia(prefix, v).slice(0, maxDigitos(prefix))); setError(''); }} />
        </View>

        <Text style={s.label}>Contraseña</Text>
        <TextInput style={s.input} placeholder="••••••••" placeholderTextColor={C.textFaint}
          secureTextEntry value={password} onChangeText={v => { setPassword(v); setError(''); }}
          onSubmitEditing={submit} />

        {!!error && <Text style={s.errorTxt}>{error}</Text>}

        <TouchableOpacity style={[s.btnPrimary, busy && { opacity: 0.6 }]} disabled={busy} onPress={submit}>
          {busy ? <ActivityIndicator color="#fff" /> : <Text style={s.btnPrimaryTxt}>Entrar</Text>}
        </TouchableOpacity>

        <Text style={s.authHint}>
          ¿No tienes cuenta? Descarga EGChat en tu teléfono para registrarte.
        </Text>
      </View>
    </View>
  );
}

// ── ChatList ──────────────────────────────────────────────────────
function ChatList({ chats, uid, activeId, onSelect, search, onSearch }: {
  chats: ChatRow[]; uid?: string; activeId?: string | null;
  onSelect: (id: string) => void; search: string; onSearch: (q: string) => void;
}) {
  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return chats;
    return chats.filter(c =>
      chatName(c, uid).toLowerCase().includes(q) ||
      String(c.last_message?.text || '').toLowerCase().includes(q)
    );
  }, [chats, search, uid]);

  const previewText = (c: ChatRow) => {
    const lm = c.last_message;
    if (!lm) return 'Sin mensajes';
    if (lm.type === 'image') return '📷 Foto';
    if (lm.type === 'audio') return '🎤 Audio';
    if (lm.type === 'video') return '🎬 Vídeo';
    if (lm.type === 'call') return '📞 Llamada';
    if (lm.type === 'payment') return '💳 Pago';
    return lm.text || 'Sin mensajes';
  };

  return (
    <View style={s.listCol}>
      {/* Head */}
      <View style={s.listHead}>
        <Text style={s.listTitle}>Chats</Text>
        <View style={s.listBadge}><Text style={s.listBadgeTxt}>{chats.length}</Text></View>
        <View style={{ flex: 1 }} />
        <TouchableOpacity style={s.newChatBtn}>
          <Text style={{ color: C.primary, fontSize: 22, lineHeight: 24 }}>✏️</Text>
        </TouchableOpacity>
      </View>
      {/* Search */}
      <View style={s.searchBar}>
        <Text style={{ fontSize: 14, opacity: 0.5 }}>🔍</Text>
        <TextInput style={s.searchInput} placeholder="Buscar chat o mensaje"
          placeholderTextColor={C.textFaint} value={search} onChangeText={onSearch} />
        {!!search && (
          <TouchableOpacity onPress={() => onSearch('')}>
            <Text style={{ color: C.textFaint, fontSize: 16 }}>✕</Text>
          </TouchableOpacity>
        )}
      </View>
      {/* List */}
      <ScrollView style={{ flex: 1 }} contentContainerStyle={{ paddingBottom: 12 }}>
        {filtered.length === 0 && (
          <Text style={s.emptyHint}>
            {search ? 'Sin resultados.' : 'No hay chats todavía.'}
          </Text>
        )}
        {filtered.map(c => {
          const name = chatName(c, uid);
          const avatar = chatAvatar(c, uid);
          const preview = previewText(c);
          const unread = c.unread_count || 0;
          const active = c.id === activeId;
          return (
            <TouchableOpacity key={c.id} onPress={() => onSelect(c.id)}
              style={[s.chatRow, active && s.chatRowActive]}>
              <View style={{ position: 'relative' }}>
                <Ava src={avatar} name={name} size={48} />
                {unread > 0 && (
                  <View style={s.dotBadge}>
                    <Text style={s.dotBadgeTxt}>{unread > 99 ? '99+' : unread}</Text>
                  </View>
                )}
              </View>
              <View style={{ flex: 1, gap: 3 }}>
                <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
                  <Text style={s.chatRowName} numberOfLines={1}>{name}</Text>
                  <Text style={s.chatRowTime}>{fmtTime(c.updated_at)}</Text>
                </View>
                <Text style={[s.chatRowPreview, unread > 0 && { color: C.text, fontWeight: '600' }]}
                  numberOfLines={1}>{preview}</Text>
              </View>
            </TouchableOpacity>
          );
        })}
      </ScrollView>
    </View>
  );
}

// ── Conversation ──────────────────────────────────────────────────
function Conversation({ chat, uid, messages, loading, onSend, onBack }: {
  chat: ChatRow | null; uid?: string; messages: any[];
  loading: boolean; onSend: (text: string) => void; onBack?: () => void;
}) {
  const [draft, setDraft] = useState('');
  const scrollRef = useRef<ScrollView>(null);

  useEffect(() => { setDraft(''); }, [chat?.id]);
  useEffect(() => {
    const t = setTimeout(() => scrollRef.current?.scrollToEnd?.({ animated: true }), 100);
    return () => clearTimeout(t);
  }, [messages.length, chat?.id]);

  if (!chat) {
    return (
      <View style={s.convPlaceholder}>
        {Platform.OS === 'web' && (
          // @ts-ignore
          <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 16 }}>
            {/* @ts-ignore */}
            <div style={{ width: 80, height: 80, borderRadius: 40, background: 'rgba(0,200,83,0.1)',
              border: '2px solid rgba(0,200,83,0.2)', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
              {/* @ts-ignore */}
              <img src="/egchat-logo.png?v=3" style={{ width: 60, height: 60, borderRadius: 30, objectFit: 'cover' }} />
            </div>
            {/* @ts-ignore */}
            <div style={{ textAlign: 'center' }}>
              {/* @ts-ignore */}
              <div style={{ color: '#fff', fontSize: 18, fontWeight: 700, marginBottom: 8 }}>Selecciona un chat</div>
              {/* @ts-ignore */}
              <div style={{ color: 'rgba(255,255,255,0.45)', fontSize: 14 }}>
                Elige una conversación de la izquierda para leerla y responder aquí.
              </div>
            </div>
          </div>
        )}
      </View>
    );
  }

  const name = chatName(chat, uid);
  const avatar = chatAvatar(chat, uid);
  const isGroup = chat.type === 'group';

  const send = () => {
    const t = draft.trim();
    if (!t) return;
    setDraft('');
    onSend(t);
  };

  const handleKey = (e: any) => {
    if (e.nativeEvent?.key === 'Enter' && !e.nativeEvent?.shiftKey) {
      e.preventDefault?.();
      send();
    }
  };

  return (
    <View style={s.convCol}>
      {/* Header */}
      <View style={s.convHead}>
        {onBack && (
          <TouchableOpacity onPress={onBack} style={s.backBtn}>
            <Text style={{ color: C.textDim, fontSize: 20 }}>‹</Text>
          </TouchableOpacity>
        )}
        <Ava src={avatar} name={name} size={40} />
        <View style={{ flex: 1, marginLeft: 12 }}>
          <Text style={s.convHeadName} numberOfLines={1}>{name}</Text>
          <Text style={s.convHeadSub}>
            {isGroup ? `Grupo · ${(chat.participants || []).length} miembros` : 'Conversación privada'}
          </Text>
        </View>
        <TouchableOpacity style={s.iconBtn}>
          <Text style={{ fontSize: 18 }}>📞</Text>
        </TouchableOpacity>
        <TouchableOpacity style={s.iconBtn}>
          <Text style={{ fontSize: 18 }}>🔍</Text>
        </TouchableOpacity>
      </View>

      {/* Messages */}
      <ScrollView ref={scrollRef} style={s.msgScroll} contentContainerStyle={s.msgContent}>
        {loading && messages.length === 0 && (
          <ActivityIndicator color={C.primary} style={{ marginTop: 40 }} />
        )}
        {!loading && messages.length === 0 && (
          <View style={{ alignItems: 'center', marginTop: 40, gap: 8 }}>
            <Text style={{ fontSize: 32 }}>💬</Text>
            <Text style={s.emptyHint}>Aún no hay mensajes. ¡Envía el primero!</Text>
          </View>
        )}
        {messages.map((m, i) => {
          const own = String(m.sender_id) === String(uid);
          const senderName = m.sender?.full_name || m.users?.full_name || '';
          const prevM = messages[i - 1];
          const showSender = !own && isGroup && senderName &&
            (!prevM || String(prevM.sender_id) !== String(m.sender_id));
          const isPayment = m.type === 'payment';
          const isCall = m.type === 'call';
          const isMissedCall = m.type === 'missed_call';

          if (isPayment) {
            return (
              <View key={m.id} style={{ alignItems: 'center', marginVertical: 4 }}>
                <View style={s.systemMsg}>
                  <Text style={s.systemMsgTxt}>
                    💳 {own ? 'Enviaste' : 'Recibiste'} {m.amount ? `${Number(m.amount).toLocaleString()} XAF` : 'un pago'}
                  </Text>
                </View>
              </View>
            );
          }
          if (isCall || isMissedCall) {
            return (
              <View key={m.id} style={{ alignItems: 'center', marginVertical: 4 }}>
                <View style={s.systemMsg}>
                  <Text style={s.systemMsgTxt}>
                    {isMissedCall ? '📵 Llamada perdida' : '📞 Llamada'} · {fmtTime(m.created_at)}
                  </Text>
                </View>
              </View>
            );
          }

          return (
            <View key={m.id} style={[s.bubbleWrap, own ? s.bubbleWrapOwn : s.bubbleWrapOther]}>
              {!own && isGroup && (
                <Ava src={m.sender?.avatar_url} name={senderName} size={28} />
              )}
              <View style={{ maxWidth: '65%', gap: 2 }}>
                {showSender && (
                  <Text style={s.bubbleSender}>{senderName}</Text>
                )}
                <View style={[s.bubble, own ? s.bubbleOwn : s.bubbleOther]}>
                  {m.type === 'image' && m.media_url ? (
                    // @ts-ignore
                    <img src={m.media_url} alt="foto"
                      style={{ maxWidth: 280, maxHeight: 200, borderRadius: 10, display: 'block' }} />
                  ) : null}
                  {m.text ? (
                    <Text style={s.bubbleTxt}>{m.text}</Text>
                  ) : null}
                  <Text style={s.bubbleTime}>{fmtTime(m.created_at)}{own ? ' ✓✓' : ''}</Text>
                </View>
              </View>
            </View>
          );
        })}
      </ScrollView>

      {/* Composer */}
      <View style={s.composer}>
        <TouchableOpacity style={s.iconBtn}>
          <Text style={{ fontSize: 20, opacity: 0.6 }}>😊</Text>
        </TouchableOpacity>
        <TouchableOpacity style={s.iconBtn}>
          <Text style={{ fontSize: 20, opacity: 0.6 }}>📎</Text>
        </TouchableOpacity>
        <TextInput
          style={s.composerInput}
          placeholder="Escribe un mensaje…"
          placeholderTextColor={C.textFaint}
          value={draft}
          onChangeText={setDraft}
          onKeyPress={handleKey}
          multiline
        />
        <TouchableOpacity
          style={[s.sendBtn, !draft.trim() && s.sendBtnDim]}
          onPress={send}
        >
          <Text style={{ color: draft.trim() ? '#fff' : C.textFaint, fontSize: 18 }}>➤</Text>
        </TouchableOpacity>
      </View>
    </View>
  );
}

// ── InfoPanel ─────────────────────────────────────────────────────
function InfoPanel({ chat, uid, user, balance }: {
  chat: ChatRow | null; uid?: string; user: any; balance: number | null;
}) {
  const name = chat ? chatName(chat, uid) : '';
  const avatar = chat ? chatAvatar(chat, uid) : null;

  return (
    <View style={s.infoCol}>
      {/* Chat info */}
      {chat ? (
        <View style={s.infoCard}>
          <Text style={s.infoSectionLabel}>Información del chat</Text>
          <View style={{ alignItems: 'center', paddingVertical: 12, gap: 6 }}>
            <Ava src={avatar} name={name} size={72} />
            <Text style={s.infoName}>{name}</Text>
            <Text style={s.infoSub}>{chat.type === 'group' ? 'Grupo' : 'Chat privado'}</Text>
          </View>
          {chat.participants?.length > 0 && (
            <>
              <Text style={s.infoLabel}>Participantes</Text>
              {(chat.participants || []).slice(0, 6).map((p, i) => {
                const { name: pn, avatar: pa } = participantOf(p);
                return (
                  <View key={i} style={s.partRow}>
                    <Ava src={pa} name={pn} size={32} />
                    <Text style={s.partName} numberOfLines={1}>{pn || 'Usuario'}</Text>
                  </View>
                );
              })}
            </>
          )}
        </View>
      ) : (
        <View style={s.infoCard}>
          <Text style={s.infoSectionLabel}>Información</Text>
          <Text style={s.infoSub}>Selecciona un chat para ver sus datos.</Text>
        </View>
      )}

      {/* Mi perfil */}
      <View style={s.infoCard}>
        <Text style={s.infoSectionLabel}>Mi perfil</Text>
        <View style={{ alignItems: 'center', paddingVertical: 12, gap: 6 }}>
          <Ava src={user?.avatar_url} name={user?.full_name} size={64} />
          <Text style={s.infoName}>{user?.full_name || 'Usuario'}</Text>
          <Text style={s.infoSub}>{user?.phone || ''}</Text>
        </View>
        <View style={s.balanceBox}>
          <Text style={s.balanceLabel}>💰 Monedero</Text>
          <Text style={s.balanceAmt}>
            {balance == null ? '—' : `${Number(balance).toLocaleString()} XAF`}
          </Text>
        </View>
      </View>
    </View>
  );
}

// ── WebApp (shell autenticado) ────────────────────────────────────
function WebApp({ user, onLogout }: { user: any; onLogout: () => void }) {
  const [chats, setChats]           = useState<ChatRow[]>([]);
  const [activeChatId, setActive]   = useState<string | null>(null);
  const [messages, setMessages]     = useState<any[]>([]);
  const [search, setSearch]         = useState('');
  const [loadingChats, setLoadingC] = useState(true);
  const [loadingMsgs, setLoadingM]  = useState(false);
  const [balance, setBalance]       = useState<number | null>(null);
  const uid = user?.id;

  const fetchChats = useCallback(async () => {
    try {
      const list = await chatAPI.getChats();
      setChats(Array.isArray(list) ? (list as ChatRow[]) : []);
    } catch {}
    finally { setLoadingC(false); }
  }, []);

  const fetchMessages = useCallback(async (cid: string) => {
    setLoadingM(true);
    try {
      const msgs = await chatAPI.getMessages(cid, 1, 60);
      setMessages(Array.isArray(msgs) ? msgs : []);
    } catch {}
    finally { setLoadingM(false); }
  }, []);

  useEffect(() => {
    fetchChats();
    walletAPI.getBalance().then(r => setBalance(r?.balance ?? null)).catch(() => {});
    const iv = setInterval(fetchChats, 7000);
    return () => clearInterval(iv);
  }, [fetchChats]);

  useEffect(() => {
    if (!activeChatId) { setMessages([]); return; }
    fetchMessages(activeChatId);
    const iv = setInterval(() => fetchMessages(activeChatId), 4000);
    return () => clearInterval(iv);
  }, [activeChatId, fetchMessages]);

  const activeChat = useMemo(
    () => chats.find(c => c.id === activeChatId) || null,
    [chats, activeChatId],
  );

  const send = async (text: string) => {
    if (!activeChatId) return;
    // Optimistic
    const tmp = { id: 'tmp-' + Date.now(), text, sender_id: uid, created_at: new Date().toISOString() };
    setMessages(prev => [...prev, tmp]);
    try {
      await chatAPI.sendMessage(activeChatId, { text });
      await fetchMessages(activeChatId);
      fetchChats();
    } catch {}
  };

  return (
    <View style={s.shell}>
      {/* Top bar */}
      <View style={s.topBar}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
          <EGLogo size={34} />
          <Text style={s.topBarTitle}>EGChat Web</Text>
        </View>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 14 }}>
          {balance != null && (
            <View style={s.balChip}>
              <Text style={s.balChipTxt}>{Number(balance).toLocaleString()} XAF</Text>
            </View>
          )}
          <Ava src={user?.avatar_url} name={user?.full_name} size={32} />
          <Text style={s.topBarUser} numberOfLines={1}>{user?.full_name}</Text>
          <TouchableOpacity style={s.logoutBtn} onPress={onLogout}>
            <Text style={s.logoutTxt}>Salir</Text>
          </TouchableOpacity>
        </View>
      </View>

      {/* Body: 3 columns */}
      <View style={s.body}>
        {/* Col 1 — chats */}
        {loadingChats && chats.length === 0 ? (
          <View style={[s.listCol, { alignItems: 'center', justifyContent: 'center' }]}>
            <ActivityIndicator color={C.primary} />
          </View>
        ) : (
          <ChatList
            chats={chats} uid={uid}
            activeId={activeChatId}
            onSelect={id => setActive(id)}
            search={search} onSearch={setSearch}
          />
        )}

        {/* Col 2 — conversation */}
        <Conversation
          chat={activeChat} uid={uid}
          messages={messages} loading={loadingMsgs}
          onSend={send}
        />

        {/* Col 3 — info */}
        <InfoPanel chat={activeChat} uid={uid} user={user} balance={balance} />
      </View>
    </View>
  );
}

// ── Entry ─────────────────────────────────────────────────────────
export default function WebIndexScreen() {
  const { width } = useWindowDimensions();
  const [phase, setPhase] = useState<'boot' | 'auth' | 'app'>('boot');
  const [user, setUser]   = useState<any>(null);

  const isWeb = Platform.OS === 'web';

  // narrow screen → native flow
  useEffect(() => {
    if (!isWeb) return;
    if (width > 0 && width <= 768) {
      setTimeout(() => router.replace('/welcome' as any), 0);
    }
  }, [width, isWeb]);

  // restore session
  useEffect(() => {
    if (!isWeb || phase !== 'boot') return;
    let alive = true;
    (async () => {
      try {
        const authed = await authAPI.isAuthenticated();
        if (!authed) { if (alive) setPhase('auth'); return; }
        const me = await authAPI.me().catch(() => null);
        if (me?.id && alive) { setUser(me); setPhase('app'); }
        else if (alive) setPhase('auth');
      } catch { if (alive) setPhase('auth'); }
    })();
    return () => { alive = false; };
  }, [isWeb, phase]);

  const logout = async () => {
    await authAPI.logout().catch(() => {});
    setUser(null);
    setPhase('auth');
  };

  if (phase === 'boot') {
    return (
      <View style={s.bootRoot}>
        <EGLogo size={56} />
        <ActivityIndicator color={C.primary} style={{ marginTop: 20 }} />
      </View>
    );
  }
  if (phase === 'auth') {
    return <AuthScreen onDone={u => { setUser(u); setPhase('app'); }} />;
  }
  return <WebApp user={user} onLogout={logout} />;
}

// ── Styles ────────────────────────────────────────────────────────
const s = StyleSheet.create({
  bootRoot: { flex: 1, backgroundColor: C.bg, alignItems: 'center', justifyContent: 'center' },

  // Auth
  authRoot: { flex: 1, backgroundColor: C.bg, alignItems: 'center', justifyContent: 'center', padding: 24 },
  authCard: {
    width: 460, maxWidth: '100%' as any, backgroundColor: C.bgCard,
    borderRadius: 20, borderWidth: 1, borderColor: C.border,
    padding: 36, gap: 8,
  },
  authHead: { flexDirection: 'row', alignItems: 'center', gap: 14, marginBottom: 20 },
  authTitle: { color: C.text, fontSize: 20, fontWeight: '800', flex: 1 },
  authHint: { color: C.textFaint, fontSize: 13, textAlign: 'center', marginTop: 16, lineHeight: 18 },
  label: { color: C.textDim, fontSize: 11, textTransform: 'uppercase', letterSpacing: 0.6, marginTop: 10, marginBottom: 6 },
  input: {
    backgroundColor: '#0D1322', borderRadius: 10, borderWidth: 1, borderColor: C.border,
    paddingHorizontal: 14, paddingVertical: 12, color: C.text, fontSize: 15,
  },
  phoneRow: { flexDirection: 'row', gap: 8, alignItems: 'stretch' },
  phonePfx: {
    backgroundColor: C.bgHover, borderRadius: 10, borderWidth: 1, borderColor: C.border,
    paddingHorizontal: 14, justifyContent: 'center',
  },
  chip: {
    paddingHorizontal: 10, paddingVertical: 7, borderRadius: 8,
    backgroundColor: C.bgCard, borderWidth: 1, borderColor: C.border, marginRight: 6,
  },
  chipOn: { backgroundColor: C.primary, borderColor: C.primary },
  chipTxt: { color: C.textDim, fontSize: 13 },
  chipTxtOn: { color: '#fff', fontWeight: '700' },
  errorTxt: { color: '#ff7070', fontSize: 13, marginTop: 6 },
  btnPrimary: {
    backgroundColor: C.primary, borderRadius: 12, height: 50,
    alignItems: 'center', justifyContent: 'center', marginTop: 8,
  },
  btnPrimaryTxt: { color: '#fff', fontWeight: '800', fontSize: 16 },

  // Shell
  shell: { flex: 1, backgroundColor: C.bg },
  topBar: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between',
    paddingHorizontal: 20, paddingVertical: 10,
    backgroundColor: C.bgPanel, borderBottomWidth: 1, borderBottomColor: C.border,
    height: 54,
  },
  topBarTitle: { color: C.text, fontSize: 17, fontWeight: '800' },
  topBarUser: { color: C.text, fontSize: 14, maxWidth: 160 },
  balChip: {
    backgroundColor: 'rgba(0,200,83,0.12)', borderRadius: 999,
    paddingHorizontal: 14, paddingVertical: 5,
    borderWidth: 1, borderColor: 'rgba(0,200,83,0.3)',
  },
  balChipTxt: { color: C.primary, fontWeight: '700', fontSize: 13 },
  logoutBtn: {
    paddingHorizontal: 12, paddingVertical: 6, borderRadius: 8,
    backgroundColor: 'rgba(239,68,68,0.1)', borderWidth: 1, borderColor: 'rgba(239,68,68,0.2)',
  },
  logoutTxt: { color: C.danger, fontWeight: '700', fontSize: 13 },

  body: { flex: 1, flexDirection: 'row' },

  // Chat list col
  listCol: {
    width: 320, flexShrink: 0,
    backgroundColor: C.bgPanel,
    borderRightWidth: 1, borderRightColor: C.border,
  },
  listHead: {
    flexDirection: 'row', alignItems: 'center', gap: 8,
    paddingHorizontal: 16, paddingTop: 14, paddingBottom: 10,
  },
  listTitle: { color: C.text, fontSize: 18, fontWeight: '800' },
  listBadge: {
    backgroundColor: 'rgba(0,200,83,0.15)', borderRadius: 999,
    paddingHorizontal: 8, paddingVertical: 2,
  },
  listBadgeTxt: { color: C.primary, fontSize: 11, fontWeight: '700' },
  newChatBtn: { padding: 6 },
  searchBar: {
    flexDirection: 'row', alignItems: 'center', gap: 8,
    marginHorizontal: 12, marginBottom: 8, paddingHorizontal: 12, paddingVertical: 8,
    backgroundColor: C.bgCard, borderRadius: 10, borderWidth: 1, borderColor: C.border,
  },
  searchInput: { flex: 1, color: C.text, fontSize: 14 },
  emptyHint: { color: C.textFaint, fontSize: 13, textAlign: 'center', marginTop: 32 },

  chatRow: {
    flexDirection: 'row', alignItems: 'center', gap: 12,
    paddingHorizontal: 14, paddingVertical: 10,
    borderRadius: 10, marginHorizontal: 6, marginVertical: 1,
  },
  chatRowActive: { backgroundColor: C.bgActive },
  chatRowName: { color: C.text, fontSize: 15, fontWeight: '600', flex: 1 },
  chatRowTime: { color: C.textFaint, fontSize: 11 },
  chatRowPreview: { color: C.textDim, fontSize: 13 },
  dotBadge: {
    position: 'absolute', bottom: -2, right: -2,
    backgroundColor: C.primary, borderRadius: 999,
    minWidth: 20, paddingHorizontal: 4, paddingVertical: 1,
    alignItems: 'center',
  },
  dotBadgeTxt: { color: '#fff', fontSize: 10, fontWeight: '800' },

  // Conversation col
  convCol: { flex: 1, backgroundColor: C.bg },
  convPlaceholder: { flex: 1, alignItems: 'center', justifyContent: 'center', backgroundColor: C.bg },
  convHead: {
    flexDirection: 'row', alignItems: 'center', gap: 4,
    paddingHorizontal: 16, paddingVertical: 10,
    backgroundColor: C.bgPanel, borderBottomWidth: 1, borderBottomColor: C.border, height: 60,
  },
  convHeadName: { color: C.text, fontSize: 15, fontWeight: '700' },
  convHeadSub: { color: C.textFaint, fontSize: 12 },
  backBtn: { paddingRight: 8 },
  iconBtn: { width: 36, height: 36, alignItems: 'center', justifyContent: 'center', borderRadius: 8 },

  msgScroll: { flex: 1 },
  msgContent: { paddingHorizontal: 24, paddingVertical: 16, gap: 6 },

  bubbleWrap: { flexDirection: 'row', gap: 8, alignItems: 'flex-end' },
  bubbleWrapOwn: { justifyContent: 'flex-end' },
  bubbleWrapOther: { justifyContent: 'flex-start' },
  bubble: {
    borderRadius: 16, paddingHorizontal: 14, paddingVertical: 9, gap: 4,
  },
  bubbleOwn: { backgroundColor: C.own, borderBottomRightRadius: 4 },
  bubbleOther: { backgroundColor: '#1A2540', borderBottomLeftRadius: 4 },
  bubbleSender: { color: C.primary, fontSize: 11, fontWeight: '700', marginLeft: 2, marginBottom: 2 },
  bubbleTxt: { color: C.text, fontSize: 14, lineHeight: 20 },
  bubbleTime: { color: 'rgba(255,255,255,0.4)', fontSize: 10, alignSelf: 'flex-end' },
  systemMsg: {
    backgroundColor: 'rgba(255,255,255,0.05)', borderRadius: 999,
    paddingHorizontal: 16, paddingVertical: 5,
  },
  systemMsgTxt: { color: C.textFaint, fontSize: 12 },

  composer: {
    flexDirection: 'row', alignItems: 'flex-end', gap: 8,
    paddingHorizontal: 16, paddingVertical: 10,
    backgroundColor: C.bgPanel, borderTopWidth: 1, borderTopColor: C.border,
    minHeight: 60,
  },
  composerInput: {
    flex: 1, backgroundColor: C.bgCard, color: C.text, fontSize: 14,
    borderRadius: 12, borderWidth: 1, borderColor: C.border,
    paddingHorizontal: 14, paddingVertical: 10, maxHeight: 120,
  },
  sendBtn: {
    width: 42, height: 42, borderRadius: 12, backgroundColor: C.primary,
    alignItems: 'center', justifyContent: 'center',
  },
  sendBtnDim: { backgroundColor: C.bgHover },

  // Info col
  infoCol: {
    width: 272, flexShrink: 0,
    backgroundColor: C.bgPanel,
    borderLeftWidth: 1, borderLeftColor: C.border,
    padding: 14, gap: 12,
  },
  infoCard: {
    backgroundColor: C.bgCard, borderRadius: 14,
    borderWidth: 1, borderColor: C.border, padding: 14, gap: 8,
  },
  infoSectionLabel: {
    color: C.textFaint, fontSize: 10,
    textTransform: 'uppercase', letterSpacing: 1, fontWeight: '700',
  },
  infoName: { color: C.text, fontSize: 15, fontWeight: '700', textAlign: 'center' },
  infoSub: { color: C.textDim, fontSize: 12, textAlign: 'center' },
  infoLabel: {
    color: C.textFaint, fontSize: 10,
    textTransform: 'uppercase', letterSpacing: 0.6, marginTop: 8, fontWeight: '600',
  },
  partRow: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  partName: { color: C.textDim, fontSize: 13, flex: 1 },
  balanceBox: {
    backgroundColor: 'rgba(0,200,83,0.07)', borderRadius: 10,
    padding: 12, alignItems: 'center', gap: 4,
    borderWidth: 1, borderColor: 'rgba(0,200,83,0.15)',
  },
  balanceLabel: { color: C.textDim, fontSize: 11 },
  balanceAmt: { color: C.primary, fontSize: 20, fontWeight: '900' },
});
