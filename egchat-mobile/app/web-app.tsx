/**
 * EGChat Web — diseño escritorio moderno, 3 columnas
 * Solo se renderiza en Platform.OS === 'web'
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
import { authAPI, chatAPI, walletAPI, liaAPI, getToken, clearToken } from '../src/api';
import { maxDigitos, nacionalLimpia, nacionalValida } from '../src/utils/phonePlan';

// ─── Paleta ──────────────────────────────────────────────────────────────────
const C = {
  primary: '#00C853',
  teal: '#00C8A0',
  blue: '#0099C8',
  bg: '#050810',
  bgPanel: '#0D1324',
  bgCard: '#141C30',
  bgHover: '#1A2540',
  bgActive: '#1E2D4A',
  border: 'rgba(255,255,255,0.08)',
  text: '#FFFFFF',
  textDim: 'rgba(255,255,255,0.6)',
  red: '#FF4444',
  yellow: '#FFB300',
};

// ─── Países ───────────────────────────────────────────────────────────────────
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

// ─── Helpers HTML (web only) ──────────────────────────────────────────────────
function WebStyle({ css }: { css: string }) {
  if (Platform.OS !== 'web') return null;
  return (
    // @ts-ignore
    <style dangerouslySetInnerHTML={{ __html: css }} />
  );
}

// ─── Avatar helper ────────────────────────────────────────────────────────────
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
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  // @ts-ignore
  const canvasRef = useRef<any>(null);
  const pollRef = useRef<ReturnType<typeof setInterval> | null>(null);

  const generateQR = useCallback(async () => {
    setLoading(true);
    setError('');
    setQrToken(null);
    try {
      const res = await fetch(`${QR_API}/api/auth/qr/generate`, { method: 'POST' });
      if (!res.ok) throw new Error('No se pudo generar el QR');
      const data = await res.json();
      const token: string = data.token || data.qr_token || data.id;
      if (!token) throw new Error('Respuesta inválida del servidor');
      setQrToken(token);
    } catch (e: any) {
      setError(e.message || 'Error generando QR');
    } finally {
      setLoading(false);
    }
  }, []);

  // Draw QR on canvas when token is ready
  useEffect(() => {
    if (!qrToken || Platform.OS !== 'web') return;
    const draw = () => {
      if (canvasRef.current && (window as any).QRCode) {
        (window as any).QRCode.toCanvas(
          canvasRef.current,
          `egchat://qr/${qrToken}`,
          { width: 240, margin: 2, color: { dark: '#000000', light: '#FFFFFF' } },
          () => {},
        );
      } else {
        setTimeout(draw, 300);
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
          setError('QR expirado. Genera uno nuevo.');
        }
      } catch {}
    }, 2000);
    return () => { if (pollRef.current) clearInterval(pollRef.current); };
  }, [qrToken, onLogin]);

  useEffect(() => { generateQR(); }, [generateQR]);

  return (
    <View style={styles.qrContainer}>
      <View style={styles.qrBox}>
        {loading && <ActivityIndicator color={C.teal} size="large" />}
        {!loading && qrToken && Platform.OS === 'web' && (
          // @ts-ignore
          <canvas ref={canvasRef} style={{ borderRadius: 12, display: 'block' }} />
        )}
        {!loading && !qrToken && (
          <View style={styles.qrPlaceholder}>
            <Text style={styles.qrPlaceholderText}>📱</Text>
          </View>
        )}
      </View>
      {error ? <Text style={styles.errorText}>{error}</Text> : null}
      <View style={styles.qrSteps}>
        <Text style={styles.qrStep}>1. Abre EGChat en tu móvil</Text>
        <Text style={styles.qrStep}>2. Ve a Ajustes → Dispositivos vinculados</Text>
        <Text style={styles.qrStep}>3. Escanea este código QR</Text>
      </View>
      <TouchableOpacity style={styles.qrRefreshBtn} onPress={generateQR}>
        <Text style={styles.qrRefreshText}>🔄 Nuevo QR</Text>
      </TouchableOpacity>
    </View>
  );
}

// ─── Password Login tab ───────────────────────────────────────────────────────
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
        setError('Credenciales incorrectas');
      }
    } catch (e: any) {
      setError(e.message || 'Error al iniciar sesión');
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
            fontSize: 15,
            marginBottom: 14,
            cursor: 'pointer',
            outline: 'none',
          }}
        >
          {PREFIXES.map(p => (
            // @ts-ignore
            <option key={p.code} value={p.code} style={{ background: C.bgCard }}>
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
          placeholderTextColor={C.textDim}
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
        placeholderTextColor={C.textDim}
        secureTextEntry
        value={password}
        onChangeText={setPassword}
        // @ts-ignore
        onSubmitEditing={handleLogin}
      />

      {error ? <Text style={styles.errorText}>{error}</Text> : null}

      <TouchableOpacity
        style={[styles.loginBtn, loading && { opacity: 0.6 }]}
        onPress={handleLogin}
        disabled={loading}
      >
        {loading
          ? <ActivityIndicator color="#fff" />
          : <Text style={styles.loginBtnText}>Entrar →</Text>}
      </TouchableOpacity>
    </View>
  );
}

// ─── Login Screen ─────────────────────────────────────────────────────────────
function LoginScreen({ onLogin }: { onLogin: (user: any) => void }) {
  const [tab, setTab] = useState<'pass' | 'qr'>('pass');

  const handleLogin = useCallback(async (user: any, token: string) => {
    // token already set by authAPI.login; for QR path we set it manually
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
          background: `radial-gradient(ellipse at 30% 20%, rgba(0,200,160,0.07) 0%, transparent 50%),
                       radial-gradient(ellipse at 70% 80%, rgba(0,153,200,0.07) 0%, transparent 50%),
                       linear-gradient(135deg, #050810 0%, #001a2e 50%, #002244 100%)`,
          zIndex: -1,
        }} />
      )}
      <WebStyle css={`
        @keyframes egchat-spin { from { transform: rotate(0deg); } to { transform: rotate(360deg); } }
        .egchat-logo-spin { animation: egchat-spin 8s linear infinite; }
        * { box-sizing: border-box; }
        select option { background: #141C30; }
        ::-webkit-scrollbar { width: 6px; height: 6px; }
        ::-webkit-scrollbar-track { background: #0D1324; }
        ::-webkit-scrollbar-thumb { background: rgba(255,255,255,0.15); border-radius: 3px; }
      `} />

      <View style={styles.loginCard}>
        {/* Logo */}
        <View style={styles.logoWrap}>
          {Platform.OS === 'web' ? (
            // @ts-ignore
            <img
              src="/egchat-logo.png?v=3"
              className="egchat-logo-spin"
              style={{ width: 72, height: 72, borderRadius: '50%', objectFit: 'cover' }}
              alt="EGChat"
            />
          ) : (
            <View style={styles.logoFallback}>
              <Text style={{ fontSize: 32 }}>💬</Text>
            </View>
          )}
        </View>

        <Text style={styles.loginTitle}>EGChat</Text>
        <Text style={styles.loginSubtitle}>África Central conectada</Text>

        {/* Tabs */}
        <View style={styles.tabRow}>
          <TouchableOpacity
            style={[styles.tabBtn, tab === 'pass' && styles.tabBtnActive]}
            onPress={() => setTab('pass')}
          >
            <Text style={[styles.tabBtnText, tab === 'pass' && styles.tabBtnTextActive]}>
              🔐 Contraseña
            </Text>
          </TouchableOpacity>
          <TouchableOpacity
            style={[styles.tabBtn, tab === 'qr' && styles.tabBtnActive]}
            onPress={() => setTab('qr')}
          >
            <Text style={[styles.tabBtnText, tab === 'qr' && styles.tabBtnTextActive]}>
              📷 Código QR
            </Text>
          </TouchableOpacity>
        </View>

        {tab === 'pass'
          ? <PasswordTab onLogin={handleLogin} />
          : <QRTab onLogin={handleLogin} />}

        <Text style={styles.loginFooter}>
          ¿No tienes cuenta? Descarga la app
        </Text>
      </View>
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

  return (
    <TouchableOpacity
      style={[styles.chatItem, active && styles.chatItemActive]}
      onPress={onPress}
      activeOpacity={0.8}
    >
      <Avatar url={avatar} name={name} size={40} />
      <View style={styles.chatItemInfo}>
        <View style={styles.chatItemHeader}>
          <Text style={styles.chatItemName} numberOfLines={1}>{name}</Text>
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

// ─── Message bubble ───────────────────────────────────────────────────────────
function MsgBubble({ msg, isMine }: { msg: any; isMine: boolean }) {
  const time = msg.created_at
    ? new Date(msg.created_at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
    : '';
  return (
    <View style={[styles.bubble, isMine ? styles.bubbleMine : styles.bubbleTheirs]}>
      <Text style={styles.bubbleText}>{msg.text || msg.content || ''}</Text>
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
        <Avatar url={chatAvatar} name={chatName} size={36} />
        <View style={{ marginLeft: 10 }}>
          <Text style={styles.chatPanelName}>{chatName}</Text>
          <Text style={styles.chatPanelSub}>
            {chat?.type === 'group' ? `${chat?.member_count || ''} miembros` : 'Chat privado'}
          </Text>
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
          placeholder="Escribe un mensaje..."
          placeholderTextColor={C.textDim}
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
          <Text style={styles.sendBtnText}>{sending ? '⏳' : '➤'}</Text>
        </TouchableOpacity>
      </View>
    </View>
  );
}

// ─── Chats section ────────────────────────────────────────────────────────────
function ChatsSection({ userId }: { userId: string }) {
  const [chats, setChats] = useState<any[]>([]);
  const [active, setActive] = useState<any>(null);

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

  return (
    <View style={styles.chatsLayout}>
      {/* Chat list */}
      <View style={styles.chatListCol}>
        <View style={styles.sectionHeader}>
          <Text style={styles.sectionTitle}>Mensajes</Text>
        </View>
        <ScrollView style={{ flex: 1 }}>
          {chats.length === 0 && (
            <Text style={styles.emptyText}>No hay chats aún</Text>
          )}
          {chats.map(c => (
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
              <Text style={{ fontSize: 48, marginBottom: 12 }}>💬</Text>
              <Text style={styles.noChatText}>Selecciona una conversación</Text>
            </View>
          )}
      </View>
    </View>
  );
}

// ─── Wallet section ───────────────────────────────────────────────────────────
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

  return (
    <ScrollView style={styles.sectionPad}>
      {/* Balance card */}
      {Platform.OS === 'web' ? (
        // @ts-ignore
        <div style={{
          background: 'linear-gradient(135deg, #00C8A0 0%, #0099C8 50%, #00C853 100%)',
          borderRadius: 20,
          padding: '32px 28px',
          marginBottom: 24,
          boxShadow: '0 8px 32px rgba(0,200,160,0.25)',
        }}>
          {/* @ts-ignore */}
          <div style={{ color: 'rgba(255,255,255,0.75)', fontSize: 14, marginBottom: 8, fontFamily: 'system-ui' }}>
            Saldo disponible
          </div>
          {/* @ts-ignore */}
          <div style={{ color: '#fff', fontSize: 42, fontWeight: '800', fontFamily: 'system-ui', letterSpacing: -1 }}>
            {loading ? '—' : `${fmtAmount(balance ?? 0)} ${currency}`}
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
        <View style={[styles.walletActionBtn, { backgroundColor: C.teal }]}>
          <Text style={styles.walletActionText}>↑ Enviar</Text>
        </View>
        <View style={[styles.walletActionBtn, { backgroundColor: C.blue }]}>
          <Text style={styles.walletActionText}>↓ Recargar</Text>
        </View>
      </View>

      {/* Transactions */}
      <Text style={styles.subsectionTitle}>Últimas transacciones</Text>
      {loading && <ActivityIndicator color={C.teal} style={{ marginTop: 20 }} />}
      {txs.map((tx, i) => {
        const isOut = tx.amount < 0 || tx.type === 'debit' || tx.direction === 'out';
        const amt = typeof tx.amount === 'number' ? tx.amount : 0;
        const date = tx.created_at ? new Date(tx.created_at).toLocaleDateString('es-GQ') : '';
        return (
          <View key={tx.id || i} style={styles.txRow}>
            <View style={[styles.txIcon, { backgroundColor: isOut ? C.red + '22' : C.primary + '22' }]}>
              <Text style={{ fontSize: 18 }}>{isOut ? '↑' : '↓'}</Text>
            </View>
            <View style={styles.txInfo}>
              <Text style={styles.txConcept} numberOfLines={1}>
                {tx.description || tx.concept || (isOut ? 'Envío' : 'Recarga')}
              </Text>
              <Text style={styles.txDate}>{date}</Text>
            </View>
            <Text style={[styles.txAmount, { color: isOut ? C.red : C.primary }]}>
              {isOut ? '-' : '+'}{fmtAmount(Math.abs(amt))} {tx.currency || currency}
            </Text>
          </View>
        );
      })}
      {!loading && txs.length === 0 && (
        <Text style={styles.emptyText}>No hay transacciones</Text>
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
      setMessages(prev => [...prev, { role: 'assistant', content: '⚠️ Error: ' + (e.message || 'Sin respuesta') }]);
    }
    setLoading(false);
  };

  return (
    <View style={styles.liaLayout}>
      {/* LIA header */}
      <View style={styles.liaBanner}>
        {Platform.OS === 'web' ? (
          // @ts-ignore
          <img
            src="/egchat-logo.png?v=3"
            style={{ width: 44, height: 44, borderRadius: '50%', objectFit: 'cover', marginRight: 12 }}
            alt="LIA"
          />
        ) : (
          <View style={styles.liaAvatarFallback}>
            <Text style={{ fontSize: 22 }}>🤖</Text>
          </View>
        )}
        <View>
          <Text style={styles.liaName}>LIA</Text>
          <Text style={styles.liaTag}>Asistente de EGCHAT</Text>
        </View>
      </View>

      <ScrollView ref={scrollRef} style={styles.liaMessages} contentContainerStyle={styles.liaMessagesContent}>
        {messages.length === 0 && (
          <View style={styles.liaWelcome}>
            <Text style={styles.liaWelcomeText}>👋 Hola, soy LIA. ¿En qué te ayudo?</Text>
          </View>
        )}
        {messages.map((m, i) => (
          <View key={i} style={[styles.liaMsgWrap, m.role === 'user' ? styles.liaMsgUser : styles.liaMsgAssistant]}>
            <Text style={[styles.liaMsgText, m.role === 'assistant' && { color: C.text }]}>
              {m.content}
            </Text>
          </View>
        ))}
        {loading && (
          <View style={[styles.liaMsgWrap, styles.liaMsgAssistant]}>
            <ActivityIndicator color={C.teal} size="small" />
          </View>
        )}
      </ScrollView>

      <View style={styles.msgInputRow}>
        <TextInput
          style={styles.msgInput}
          placeholder="Pregunta a LIA..."
          placeholderTextColor={C.textDim}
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
          style={[styles.sendBtn, (loading || !input.trim()) && { opacity: 0.4 }]}
          onPress={send}
          disabled={loading || !input.trim()}
        >
          <Text style={styles.sendBtnText}>➤</Text>
        </TouchableOpacity>
      </View>
    </View>
  );
}

// ─── Services section ─────────────────────────────────────────────────────────
function ServicesSection() {
  const services = [
    { icon: '🌍', name: 'CEMAC', desc: 'Transferencias internacionales CEMAC', color: '#00C8A0' },
    { icon: '🤝', name: 'Djangue', desc: 'Tandas y grupos de ahorro', color: '#0099C8' },
    { icon: '🪪', name: 'ID Digital', desc: 'Verificación de identidad', color: '#7B61FF' },
    { icon: '📰', name: 'Noticias', desc: 'Actualidad de África Central', color: '#FF9500' },
    { icon: '🎓', name: 'Escuela', desc: 'Formación y cursos', color: '#00C853' },
    { icon: '🏥', name: 'Seguros', desc: 'Seguros de salud y vida', color: '#FF4444' },
  ];

  return (
    <ScrollView style={styles.sectionPad} contentContainerStyle={styles.servicesGrid}>
      {services.map((s, i) => (
        Platform.OS === 'web' ? (
          // @ts-ignore
          <div
            key={i}
            style={{
              background: C.bgCard,
              borderRadius: 16,
              padding: '24px 20px',
              border: `1px solid ${C.border}`,
              cursor: 'pointer',
              transition: 'all 0.2s',
              width: 'calc(33% - 12px)',
              minWidth: 200,
            }}
            onMouseEnter={(e: any) => { e.currentTarget.style.borderColor = s.color; e.currentTarget.style.transform = 'translateY(-2px)'; }}
            onMouseLeave={(e: any) => { e.currentTarget.style.borderColor = C.border; e.currentTarget.style.transform = 'none'; }}
          >
            {/* @ts-ignore */}
            <div style={{ fontSize: 36, marginBottom: 12 }}>{s.icon}</div>
            {/* @ts-ignore */}
            <div style={{ color: s.color, fontSize: 16, fontWeight: '700', fontFamily: 'system-ui', marginBottom: 6 }}>{s.name}</div>
            {/* @ts-ignore */}
            <div style={{ color: C.textDim, fontSize: 13, fontFamily: 'system-ui', lineHeight: '1.5' }}>{s.desc}</div>
          </div>
        ) : (
          <View key={i} style={styles.serviceCard}>
            <Text style={{ fontSize: 32, marginBottom: 10 }}>{s.icon}</Text>
            <Text style={[styles.serviceCardName, { color: s.color }]}>{s.name}</Text>
            <Text style={styles.serviceCardDesc}>{s.desc}</Text>
          </View>
        )
      ))}
    </ScrollView>
  );
}

// ─── Settings section ─────────────────────────────────────────────────────────
function SettingsSection({ user, onLogout }: { user: any; onLogout: () => void }) {
  const name = user?.full_name || 'Usuario';
  const phone = user?.phone || '';
  const avatar = user?.avatar_url;

  return (
    <ScrollView style={styles.sectionPad}>
      <View style={styles.profileCard}>
        <Avatar url={avatar} name={name} size={72} />
        <View style={{ marginLeft: 20 }}>
          <Text style={styles.profileName}>{name}</Text>
          <Text style={styles.profilePhone}>{phone}</Text>
          <View style={styles.profileBadge}>
            <Text style={styles.profileBadgeText}>✓ Verificado</Text>
          </View>
        </View>
      </View>

      <View style={styles.settingsGroup}>
        <Text style={styles.settingsGroupTitle}>Cuenta</Text>
        <TouchableOpacity style={styles.settingsItem}>
          <Text style={styles.settingsItemIcon}>👤</Text>
          <Text style={styles.settingsItemText}>Editar perfil</Text>
          <Text style={styles.settingsItemArrow}>›</Text>
        </TouchableOpacity>
        <TouchableOpacity style={styles.settingsItem}>
          <Text style={styles.settingsItemIcon}>🔒</Text>
          <Text style={styles.settingsItemText}>Seguridad</Text>
          <Text style={styles.settingsItemArrow}>›</Text>
        </TouchableOpacity>
        <TouchableOpacity style={styles.settingsItem}>
          <Text style={styles.settingsItemIcon}>🔔</Text>
          <Text style={styles.settingsItemText}>Notificaciones</Text>
          <Text style={styles.settingsItemArrow}>›</Text>
        </TouchableOpacity>
      </View>

      <View style={styles.settingsGroup}>
        <Text style={styles.settingsGroupTitle}>Aplicación</Text>
        <TouchableOpacity style={styles.settingsItem}>
          <Text style={styles.settingsItemIcon}>📜</Text>
          <Text style={styles.settingsItemText}>Términos de servicio</Text>
          <Text style={styles.settingsItemArrow}>›</Text>
        </TouchableOpacity>
        <TouchableOpacity style={styles.settingsItem}>
          <Text style={styles.settingsItemIcon}>🛡️</Text>
          <Text style={styles.settingsItemText}>Privacidad</Text>
          <Text style={styles.settingsItemArrow}>›</Text>
        </TouchableOpacity>
      </View>

      <TouchableOpacity style={styles.logoutBtn} onPress={onLogout}>
        <Text style={styles.logoutBtnText}>Cerrar sesión</Text>
      </TouchableOpacity>
    </ScrollView>
  );
}

// ─── Right panel ──────────────────────────────────────────────────────────────
function RightPanel({ section, activeChat }: { section: string; activeChat: any }) {
  if (section === 'chats' && activeChat) {
    const name = activeChat.name || activeChat.other_user?.full_name || 'Chat';
    const avatar = activeChat.avatar_url || activeChat.other_user?.avatar_url;
    return (
      <View style={styles.rightPanel}>
        <View style={styles.rightPanelContent}>
          <Avatar url={avatar} name={name} size={64} />
          <Text style={styles.rightPanelName}>{name}</Text>
          <Text style={styles.rightPanelSub}>
            {activeChat.type === 'group' ? 'Grupo' : 'Chat privado'}
          </Text>
        </View>
      </View>
    );
  }

  return (
    <View style={styles.rightPanel}>
      <View style={styles.rightPanelContent}>
        <View style={styles.rightPanelStat}>
          <Text style={styles.rightPanelStatIcon}>📱</Text>
          <Text style={styles.rightPanelStatLabel}>Versión web</Text>
          <Text style={styles.rightPanelStatValue}>2.5.2</Text>
        </View>
        <View style={styles.rightPanelStat}>
          <Text style={styles.rightPanelStatIcon}>🌍</Text>
          <Text style={styles.rightPanelStatLabel}>Región</Text>
          <Text style={styles.rightPanelStatValue}>CEMAC</Text>
        </View>
      </View>
    </View>
  );
}

// ─── Main App shell (authenticated) ──────────────────────────────────────────
function AppShell({ user: initialUser }: { user: any }) {
  const [section, setSection] = useState<'chats' | 'wallet' | 'lia' | 'services' | 'settings'>('chats');
  const [user, setUser] = useState(initialUser);
  const [balance, setBalance] = useState<string>('—');
  const [activeChat, setActiveChat] = useState<any>(null);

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

  const NAV = [
    { key: 'chats',    icon: '💬', label: 'Chats' },
    { key: 'wallet',   icon: '💳', label: 'Cartera' },
    { key: 'lia',      icon: '🤖', label: 'LIA' },
    { key: 'services', icon: '🔧', label: 'Servicios' },
    { key: 'settings', icon: '⚙️', label: 'Ajustes' },
  ];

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
      case 'settings':
        return <SettingsSection user={user} onLogout={handleLogout} />;
      default:
        return null;
    }
  };

  return (
    <View style={styles.shell}>
      {/* Left sidebar */}
      <View style={styles.sidebar}>
        {/* Logo */}
        <View style={styles.sidebarLogo}>
          {Platform.OS === 'web' ? (
            // @ts-ignore
            <img
              src="/egchat-logo.png?v=3"
              style={{ width: 32, height: 32, borderRadius: '50%', objectFit: 'cover', marginRight: 10 }}
              alt="EGChat"
            />
          ) : (
            <Text style={{ fontSize: 22, marginRight: 8 }}>💬</Text>
          )}
          <Text style={styles.sidebarLogoText}>EGChat</Text>
        </View>

        {/* Nav */}
        <View style={styles.sidebarNav}>
          {NAV.map(item => (
            <TouchableOpacity
              key={item.key}
              style={[styles.navItem, section === item.key && styles.navItemActive]}
              onPress={() => setSection(item.key as typeof section)}
              activeOpacity={0.8}
            >
              <Text style={styles.navIcon}>{item.icon}</Text>
              <Text style={[styles.navLabel, section === item.key && styles.navLabelActive]}>
                {item.label}
              </Text>
            </TouchableOpacity>
          ))}
        </View>

        {/* User + balance */}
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

      {/* Main content */}
      <View style={styles.mainContent}>
        {renderSection()}
      </View>

      {/* Right panel (desktop only) */}
      {Platform.OS === 'web' && (
        <RightPanel section={section} activeChat={activeChat} />
      )}
    </View>
  );
}

// ─── Root component ───────────────────────────────────────────────────────────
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
        <ActivityIndicator color={C.teal} size="large" />
        <Text style={[styles.textDim, { marginTop: 16 }]}>Cargando EGChat…</Text>
      </View>
    );
  }

  if (!user) {
    return <LoginScreen onLogin={setUser} />;
  }

  return <AppShell user={user} />;
}

// ─── Styles ───────────────────────────────────────────────────────────────────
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

  // Login
  loginBg: {
    flex: 1,
    backgroundColor: C.bg,
    alignItems: 'center',
    justifyContent: 'center',
    minHeight: 600,
  },
  loginCard: {
    backgroundColor: C.bgPanel,
    borderRadius: 20,
    padding: 40,
    width: 400,
    maxWidth: '90%' as any,
    alignItems: 'center',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 20 },
    shadowOpacity: 0.5,
    shadowRadius: 40,
    borderWidth: 1,
    borderColor: C.border,
  },
  logoWrap: {
    marginBottom: 16,
  },
  logoFallback: {
    width: 72,
    height: 72,
    borderRadius: 36,
    backgroundColor: C.bgCard,
    alignItems: 'center',
    justifyContent: 'center',
  },
  loginTitle: {
    color: C.text,
    fontSize: 28,
    fontWeight: '800',
    letterSpacing: -0.5,
    marginBottom: 4,
  },
  loginSubtitle: {
    color: C.textDim,
    fontSize: 14,
    marginBottom: 24,
  },
  tabRow: {
    flexDirection: 'row',
    backgroundColor: C.bgCard,
    borderRadius: 10,
    padding: 4,
    marginBottom: 24,
    width: '100%',
  },
  tabBtn: {
    flex: 1,
    paddingVertical: 8,
    borderRadius: 8,
    alignItems: 'center',
  },
  tabBtnActive: {
    backgroundColor: C.bgActive,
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
    color: C.textDim,
    fontSize: 12,
    marginTop: 20,
    textAlign: 'center',
  },

  // Password form
  pwForm: {
    width: '100%',
  },
  inputLabel: {
    color: C.textDim,
    fontSize: 12,
    fontWeight: '600',
    marginBottom: 6,
    textTransform: 'uppercase',
    letterSpacing: 0.5,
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
    backgroundColor: C.teal,
  },
  loginBtnText: {
    color: C.text,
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
  qrPlaceholderText: {
    fontSize: 64,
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
    paddingHorizontal: 20,
    paddingVertical: 8,
    backgroundColor: C.bgCard,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: C.border,
  },
  qrRefreshText: {
    color: C.text,
    fontSize: 14,
    fontWeight: '600',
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
    width: 280,
    backgroundColor: C.bgPanel,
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
  },
  navItemActive: {
    backgroundColor: C.bgActive,
  },
  navIcon: {
    fontSize: 18,
    marginRight: 12,
    width: 24,
    textAlign: 'center',
  },
  navLabel: {
    color: C.textDim,
    fontSize: 14,
    fontWeight: '500',
  },
  navLabelActive: {
    color: C.text,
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
    backgroundColor: C.bgCard,
    borderRadius: 8,
    padding: 10,
  },
  sidebarBalanceLabel: {
    color: C.textDim,
    fontSize: 12,
  },
  sidebarBalanceVal: {
    color: C.primary,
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

  // Right panel
  rightPanel: {
    width: 260,
    backgroundColor: C.bgPanel,
    borderLeftWidth: 1,
    borderLeftColor: C.border,
    padding: 20,
  },
  rightPanelContent: {
    alignItems: 'center',
    paddingTop: 20,
  },
  rightPanelName: {
    color: C.text,
    fontSize: 16,
    fontWeight: '700',
    marginTop: 12,
    textAlign: 'center',
  },
  rightPanelSub: {
    color: C.textDim,
    fontSize: 13,
    marginTop: 4,
    textAlign: 'center',
  },
  rightPanelStat: {
    alignItems: 'center',
    marginTop: 24,
    backgroundColor: C.bgCard,
    borderRadius: 12,
    padding: 16,
    width: '100%',
  },
  rightPanelStatIcon: {
    fontSize: 24,
    marginBottom: 8,
  },
  rightPanelStatLabel: {
    color: C.textDim,
    fontSize: 12,
    marginBottom: 4,
  },
  rightPanelStatValue: {
    color: C.text,
    fontSize: 15,
    fontWeight: '700',
  },

  // Section shared
  sectionHeader: {
    paddingHorizontal: 16,
    paddingVertical: 14,
    borderBottomWidth: 1,
    borderBottomColor: C.border,
  },
  sectionTitle: {
    color: C.text,
    fontSize: 16,
    fontWeight: '700',
  },
  sectionPad: {
    flex: 1,
    padding: 24,
  },
  subsectionTitle: {
    color: C.text,
    fontSize: 15,
    fontWeight: '700',
    marginBottom: 12,
    marginTop: 4,
  },
  emptyText: {
    color: C.textDim,
    fontSize: 14,
    textAlign: 'center',
    marginTop: 24,
  },

  // Chats
  chatsLayout: {
    flex: 1,
    flexDirection: 'row',
  },
  chatListCol: {
    width: 240,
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
  },
  chatItemInfo: {
    flex: 1,
    marginLeft: 10,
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
    color: C.textDim,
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
    backgroundColor: C.teal,
    borderRadius: 10,
    minWidth: 20,
    height: 20,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 5,
    marginLeft: 6,
  },
  unreadText: {
    color: C.text,
    fontSize: 11,
    fontWeight: '700',
  },
  noChatSelected: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  noChatText: {
    color: C.textDim,
    fontSize: 15,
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
    paddingHorizontal: 18,
    backgroundColor: C.bgPanel,
    borderBottomWidth: 1,
    borderBottomColor: C.border,
  },
  chatPanelName: {
    color: C.text,
    fontSize: 15,
    fontWeight: '700',
  },
  chatPanelSub: {
    color: C.textDim,
    fontSize: 12,
    marginTop: 1,
  },
  msgArea: {
    flex: 1,
    paddingHorizontal: 16,
  },
  msgAreaContent: {
    paddingVertical: 16,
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
    backgroundColor: '#1B3A2A',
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
    color: C.textDim,
    fontSize: 10,
    textAlign: 'right',
    marginTop: 3,
  },
  msgInputRow: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    padding: 12,
    paddingHorizontal: 16,
    backgroundColor: C.bgPanel,
    borderTopWidth: 1,
    borderTopColor: C.border,
  },
  msgInput: {
    flex: 1,
    backgroundColor: C.bgCard,
    borderWidth: 1,
    borderColor: C.border,
    borderRadius: 20,
    paddingHorizontal: 16,
    paddingVertical: 10,
    color: C.text,
    fontSize: 14,
    maxHeight: 100,
    marginRight: 8,
  },
  sendBtn: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: C.teal,
    alignItems: 'center',
    justifyContent: 'center',
  },
  sendBtnText: {
    color: C.text,
    fontSize: 16,
    fontWeight: '700',
  },

  // Wallet
  balanceCardFallback: {
    backgroundColor: C.teal,
    borderRadius: 20,
    padding: 28,
    marginBottom: 24,
  },
  balanceLabelFallback: {
    color: 'rgba(255,255,255,0.75)',
    fontSize: 14,
    marginBottom: 8,
  },
  balanceAmtFallback: {
    color: '#fff',
    fontSize: 36,
    fontWeight: '800',
  },
  walletActions: {
    flexDirection: 'row',
    gap: 12,
    marginBottom: 24,
  },
  walletActionBtn: {
    flex: 1,
    paddingVertical: 14,
    borderRadius: 12,
    alignItems: 'center',
  },
  walletActionText: {
    color: C.text,
    fontWeight: '700',
    fontSize: 15,
  },
  txRow: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: C.bgCard,
    borderRadius: 12,
    padding: 14,
    marginBottom: 8,
  },
  txIcon: {
    width: 40,
    height: 40,
    borderRadius: 20,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 12,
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
    color: C.textDim,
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
    backgroundColor: C.bgPanel,
    borderBottomWidth: 1,
    borderBottomColor: C.border,
  },
  liaAvatarFallback: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: C.bgCard,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 12,
  },
  liaName: {
    color: C.text,
    fontSize: 16,
    fontWeight: '800',
  },
  liaTag: {
    color: C.textDim,
    fontSize: 12,
    marginTop: 1,
  },
  liaMessages: {
    flex: 1,
    paddingHorizontal: 20,
  },
  liaMessagesContent: {
    paddingVertical: 16,
  },
  liaWelcome: {
    alignItems: 'center',
    marginTop: 40,
    marginBottom: 20,
  },
  liaWelcomeText: {
    color: C.textDim,
    fontSize: 16,
    textAlign: 'center',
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
    backgroundColor: C.bgCard,
    borderBottomLeftRadius: 4,
    borderLeftWidth: 2,
    borderLeftColor: C.teal,
  },
  liaMsgText: {
    color: C.text,
    fontSize: 14,
    lineHeight: 21,
  },

  // Services
  servicesGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 16,
  },
  serviceCard: {
    backgroundColor: C.bgCard,
    borderRadius: 16,
    padding: 20,
    borderWidth: 1,
    borderColor: C.border,
    width: 180,
    minWidth: 160,
  },
  serviceCardName: {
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
  profileCard: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: C.bgCard,
    borderRadius: 16,
    padding: 20,
    marginBottom: 24,
    borderWidth: 1,
    borderColor: C.border,
  },
  profileName: {
    color: C.text,
    fontSize: 20,
    fontWeight: '800',
    marginBottom: 4,
  },
  profilePhone: {
    color: C.textDim,
    fontSize: 14,
    marginBottom: 8,
  },
  profileBadge: {
    backgroundColor: C.primary + '22',
    paddingHorizontal: 10,
    paddingVertical: 3,
    borderRadius: 6,
    alignSelf: 'flex-start',
  },
  profileBadgeText: {
    color: C.primary,
    fontSize: 12,
    fontWeight: '600',
  },
  settingsGroup: {
    backgroundColor: C.bgCard,
    borderRadius: 14,
    marginBottom: 16,
    overflow: 'hidden',
    borderWidth: 1,
    borderColor: C.border,
  },
  settingsGroupTitle: {
    color: C.textDim,
    fontSize: 11,
    fontWeight: '700',
    textTransform: 'uppercase',
    letterSpacing: 0.8,
    paddingHorizontal: 16,
    paddingTop: 14,
    paddingBottom: 8,
  },
  settingsItem: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingVertical: 14,
    borderTopWidth: 1,
    borderTopColor: C.border,
  },
  settingsItemIcon: {
    fontSize: 18,
    marginRight: 14,
    width: 24,
    textAlign: 'center',
  },
  settingsItemText: {
    color: C.text,
    fontSize: 15,
    flex: 1,
  },
  settingsItemArrow: {
    color: C.textDim,
    fontSize: 20,
  },
  logoutBtn: {
    backgroundColor: C.red + '22',
    borderRadius: 12,
    paddingVertical: 16,
    alignItems: 'center',
    marginTop: 8,
    borderWidth: 1,
    borderColor: C.red + '44',
  },
  logoutBtnText: {
    color: C.red,
    fontWeight: '700',
    fontSize: 15,
  },
});
