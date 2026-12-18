import React, { useEffect, useState, useRef, useCallback } from 'react';
import { Stack, router, usePathname } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { View, ActivityIndicator, StyleSheet, Alert, Platform, Text, TextInput, TouchableOpacity, AppState, Modal, Animated } from 'react-native';

// ── Bloquear font scaling del sistema en toda la app ─────────────
// El usuario puede ajustar el tamaño dentro de la app, pero el
// tamaño de fuente del sistema operativo no debe afectar la UI.
// Esto evita que en iPhones/Androids con fuente "Grande" la app
// se vea distorsionada o desbordada.
if ((Text as any).defaultProps == null) (Text as any).defaultProps = {};
(Text as any).defaultProps.allowFontScaling = false;
if ((TextInput as any).defaultProps == null) (TextInput as any).defaultProps = {};
(TextInput as any).defaultProps.allowFontScaling = false;
import AsyncStorage from '@react-native-async-storage/async-storage';

// ── Red de seguridad: un error de JS no debe cerrar la app ───────
// En release, React Native cierra la app ante una excepción no capturada.
// Aquí se registra el fallo (para diagnóstico) y se evita el cierre.
type GlobalErrorUtils = {
  getGlobalHandler?: () => (e: unknown, isFatal?: boolean) => void;
  setGlobalHandler?: (h: (e: unknown, isFatal?: boolean) => void) => void;
};
const errorUtils: GlobalErrorUtils | undefined = (global as any).ErrorUtils;
if (errorUtils?.setGlobalHandler) {
  const previousHandler = errorUtils.getGlobalHandler?.();
  errorUtils.setGlobalHandler((error: unknown, isFatal?: boolean) => {
    const err = error as { message?: string; stack?: string };
    console.warn('[EGCHAT] error no capturado', isFatal, err?.message);
    AsyncStorage.setItem('egchat_last_js_error', JSON.stringify({
      message: err?.message || String(error),
      stack: err?.stack || '',
      fatal: !!isFatal,
      at: new Date().toISOString(),
    })).catch(() => {});
    if (!isFatal && previousHandler) previousHandler(error, isFatal);
  });
}

import * as NavigationBar from 'expo-navigation-bar';
import { Audio } from 'expo-av';
import * as Notifications from 'expo-notifications';
import * as Linking from 'expo-linking';
import * as Updates from 'expo-updates';
import { authAPI, clearToken, setUnauthorizedHandler, startKeepAlive, getToken, walletAPI, chatAPI } from '../src/api';
import { registerForPushNotifications, setupNotificationListeners, getDjangueNotificationRoute, clearBadge, consumePendingCall, applyNotificationAction } from '../src/notifications';
import { Colors, ThemeProvider, useThemeContext } from '../src/theme';
import { LanguageProvider, useLanguage } from '../src/context/LanguageContext';
import { FontProvider } from '../src/context/FontContext';
import { ActiveCallProvider } from '../src/context/ActiveCallContext';
import { PaymentPinProvider } from '../src/context/PaymentPinContext';
import { walletPIN } from '../src/services/walletPin';
import { MONEY_OPERATIONS_ENABLED, showMoneyUnavailableAlert } from '../src/config/walletConfig';
import { FloatingCallBar } from '../src/components/call/FloatingCallBar';
<<<<<<< HEAD
import { FloatingHomeButton } from '../src/components/FloatingHomeButton';
import { FloatingLiaButton } from '../src/components/FloatingLiaButton';
=======
import { LiveNotificationBanner } from '../src/components/LiveNotificationBanner';
import { FloatingLiaButton } from '../src/components/FloatingLiaButton';
import { FloatingHomeButton } from '../src/components/FloatingHomeButton';
import { LegalConsentGate } from '../src/components/legal/LegalConsentGate';
>>>>>>> origin/main
import { useChatStream } from '../src/hooks/useChatStream';
import { emitRealtime } from '../src/realtimeBus';
import { ToastContainer } from '../src/components/Toast';
import { LegalConsentGate } from '../src/components/legal/LegalConsentGate';
import { OfflineBanner } from '../src/components/ui';
import { UpdateBanner } from '../src/components/UpdateBanner';
import { trackUserPresence } from '../src/supabase';
import SessionManager from '../src/sessionManager';
import { NativeCallKit } from '../src/native/CallKit';
import { PushKit } from '../src/native/PushKit';
import { EGAvatar } from '../src/components/ui/EGAvatar';
// ── CallManager global — se inicializa aquí una sola vez ──────────
import { callManager } from '../src/call/CallManager';
import type { IncomingCallPayload } from '../src/call/types';

import {
  registerSession, heartbeatSession, handleSyncMessage, handleSessionRevoked,
} from '../src/services/deviceSessions';

import { addNotification, markNotificationRead, fetchWeatherIfStale, initializeLocation } from '../src/store/appStore';
import { IncomingTransferModal, type IncomingTransfer } from '../src/components/wallet/IncomingTransferModal';
import { emitTransferResolved } from '../src/utils/transferEvents';
import AccountSuspendedModal from '../src/components/AccountSuspendedModal';
import { t as tr } from '../src/translations';
interface EBState { hasError: boolean; error?: string; }
class RootErrorBoundary extends React.Component<{ children: React.ReactNode }, EBState> {
  constructor(props: any) { super(props); this.state = { hasError: false }; }
  static getDerivedStateFromError(e: Error) { return { hasError: true, error: e.message }; }
  componentDidCatch(e: Error) { console.warn('[RootErrorBoundary]', e.message); }
  render() {
    if (this.state.hasError) {
      return (
        <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', padding: 24 }}>
          <Text style={{ fontSize: 40, marginBottom: 16 }}>⚠️</Text>
          <Text style={{ fontSize: 18, fontWeight: '700', textAlign: 'center', marginBottom: 8 }}>
            Algo salió mal
          </Text>
          <Text style={{ fontSize: 13, color: '#666', textAlign: 'center', marginBottom: 24 }}>
            {this.state.error}
          </Text>
          <TouchableOpacity
            style={{ backgroundColor: '#00C8A0', paddingHorizontal: 24, paddingVertical: 12, borderRadius: 12 }}
            onPress={() => this.setState({ hasError: false })}
          >
            <Text style={{ color: '#fff', fontWeight: '700' }}>Reintentar</Text>
          </TouchableOpacity>
        </View>
      );
    }
    return this.props.children;
  }
}

// ── Deep link handler ─────────────────────────────────────────────
function handleDeepLink(url: string | null) {
  if (!url) return;
  try {
    const parsed = Linking.parse(url);

    // Share Extension: egchat-share://open
    // El contenido ya está en el App Group; el efecto de "compartir" lo consume
    // y decide destino (chat elegido en la extensión → chat, si no → selector).
    if (parsed.scheme === 'egchat-share') return;

    const path = parsed.path || '';
    if (path.startsWith('qr-login/')) {
      const sessionId = path.replace('qr-login/', '');
      if (sessionId) setTimeout(() => router.push(`/_qr-login?sessionId=${sessionId}` as any), 300);
    } else if (path.startsWith('chat/')) {
      const chatId = path.replace('chat/', '');
      if (chatId) setTimeout(() => router.push(`/chat/${chatId}` as any), 300);
    } else if (path.startsWith('user/')) {
      const userId = path.replace('user/', '');
      if (userId) setTimeout(() => router.push(`/contacts?userId=${userId}` as any), 300);
    } else if (path.startsWith('call/open/')) {
      const callId = path.replace('call/open/', '');
      if (callId) setTimeout(() => router.push(`/call/${callId}` as any), 300);
    } else if (path.startsWith('call/end/')) {
      const callId = path.replace('call/end/', '');
      if (callId) { NativeCallKit.endCall(callId); setTimeout(() => router.back(), 200); }
    }
  } catch {}
}

function StatusBarController() {
  const { isDark } = useThemeContext();
  return <StatusBar style="light" translucent backgroundColor="transparent" />;
}

function LocalizedAppContent({ children }: { children: React.ReactNode }) {
  const { language } = useLanguage();
  return <React.Fragment key={language}>{children}</React.Fragment>;
}

// Welcome es ruta especial — nunca se interrumpe con redirects
const isWelcomePath = (path: string) => path === '/welcome';
// Llamadas — el spinner de auth no debe tapar la pantalla de llamada entrante
const isCallPath = (path: string) => path.startsWith('/call/');

const isAuthPath = (path: string) =>
  path.startsWith('/(auth)')
  || path === '/login'
  || path === '/register'
  || path === '/forgot-password';

const isRootPath = (path: string) =>
  path === '/' || path === '/index' || path === '/welcome';

const BLOCKED_MONEY_ROUTES = new Set([
  '/bancos', '/cemac', '/ocio', '/supermercados', '/supermercado', '/apuestas',
  '/servicios-diarios', '/seguros-salud', '/barcos', '/mitaxi', '/mi-djangue', '/taxi-driver',
  '/djangue-create', '/djangue-admin-create', '/djangue-pay',
  '/djangue-accept', '/djangue-cycle-decision', '/monetizacion/perfil-negocio',
  '/business-profile', '/mini-app-player', '/mini-apps', '/taxi-driver-register',
  '/ajustes/security',
]);

const isBlockedMoneyRoute = (path: string) =>
  BLOCKED_MONEY_ROUTES.has(path)
  || path.startsWith('/djangue')
  || path.startsWith('/monetizacion')
  || path.startsWith('/kyc');

// ── Overlay de llamada entrante ───────────────────────────────────────────
// Se muestra encima de cualquier pantalla cuando llega una llamada con la app abierta.
function IncomingCallOverlay({
  callData, onAccept, onReject,
}: {
  callData: { callId: string; callerName: string; callerAvatar?: string; callType: string };
  onAccept: () => void;
  onReject: () => void;
}) {
  const isVideo = callData.callType === 'video';
  return (
    <Modal
      transparent
      animationType="slide"
      visible
      statusBarTranslucent
      onRequestClose={onReject}
    >
      <View style={ic.backdrop}>
        <View style={ic.card}>
          {/* Handle pill */}
          <View style={ic.handle} />

          {/* Tipo de llamada */}
          <View style={ic.callTypeRow}>
            <Text style={ic.callType}>
              {isVideo ? 'Videollamada entrante' : tr('chtVoiceCall')}
            </Text>
            {isVideo && (
              <View style={ic.videoTag}>
                <Text style={ic.videoTagText}>VIDEO</Text>
              </View>
            )}
          </View>

          {/* Avatar con indicador de video */}
          <View>
            <EGAvatar src={callData.callerAvatar} name={callData.callerName} size={72} />
            {isVideo && (
              <View style={ic.videoIndicator}>
                <Text style={ic.videoIndicatorIcon}>▶</Text>
              </View>
            )}
          </View>

          {/* Nombre */}
          <Text style={ic.name}>{callData.callerName}</Text>

          {/* Acciones */}
          <View style={ic.actions}>
            {/* Rechazar */}
            <View style={ic.actionCol}>
              <TouchableOpacity style={ic.rejectBtn} onPress={onReject} activeOpacity={0.8}>
                <Text style={ic.rejectIcon}>✕</Text>
              </TouchableOpacity>
              <Text style={ic.actionLabel}>Rechazar</Text>
            </View>
            {/* Aceptar */}
            <View style={ic.actionCol}>
              <TouchableOpacity style={ic.acceptBtn} onPress={onAccept} activeOpacity={0.8}>
                <Text style={ic.acceptIcon}>{isVideo ? '▶' : '✆'}</Text>
              </TouchableOpacity>
              <Text style={ic.actionLabel}>Aceptar</Text>
            </View>
          </View>
        </View>
      </View>
    </Modal>
  );
}

const ic = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.55)',
    justifyContent: 'flex-end',
  },
  card: {
    backgroundColor: '#1a1a1f',
    borderTopLeftRadius: 28,
    borderTopRightRadius: 28,
    paddingHorizontal: 32,
    paddingTop: 12,
    paddingBottom: 44,
    alignItems: 'center',
    gap: 12,
  },
  handle: {
    width: 36,
    height: 4,
    borderRadius: 2,
    backgroundColor: 'rgba(255,255,255,0.18)',
    marginBottom: 8,
  },
  callTypeRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginBottom: 4,
  },
  callType: { fontSize: 13, color: 'rgba(255,255,255,0.55)', letterSpacing: 0.4 },
  videoTag: {
    backgroundColor: 'rgba(255,255,255,0.12)',
    borderRadius: 8,
    paddingHorizontal: 6,
    paddingVertical: 1,
  },
  videoTagText: {
    fontSize: 10,
    color: 'rgba(255,255,255,0.6)',
    fontWeight: '600',
    letterSpacing: 0.5,
  },
  videoIndicator: {
    position: 'absolute',
    bottom: 0,
    right: 0,
    width: 22,
    height: 22,
    borderRadius: 11,
    backgroundColor: '#3b82f6',
    borderWidth: 2,
    borderColor: '#1a1a1f',
    alignItems: 'center',
    justifyContent: 'center',
  },
  videoIndicatorIcon: { fontSize: 9, color: '#fff' },
  name:     { fontSize: 22, fontWeight: '700', color: '#fff', marginTop: 4 },
  actions:  { flexDirection: 'row', gap: 52, marginTop: 20 },
  actionCol:{ alignItems: 'center', gap: 8 },
  actionLabel: { fontSize: 12, color: 'rgba(255,255,255,0.5)', fontWeight: '500' },
  rejectBtn: {
    width: 68,
    height: 68,
    borderRadius: 34,
    backgroundColor: '#ef4444',
    alignItems: 'center',
    justifyContent: 'center',
  },
  rejectIcon: { fontSize: 22, color: '#fff' },
  acceptBtn: {
    width: 68,
    height: 68,
    borderRadius: 34,
    backgroundColor: '#22c55e',
    alignItems: 'center',
    justifyContent: 'center',
  },
  acceptIcon: { fontSize: 22, color: '#fff' },
});

export default function RootLayout() {
  const [checking, setChecking]                             = useState(true);
  const [globalUserId, setGlobalUserId]                     = useState<string | undefined>(undefined);
  const [incomingTransfer, setIncomingTransfer]             = useState<IncomingTransfer | null>(null);
  const [globalWalletBalance, setGlobalWalletBalance]       = useState<number | null>(null);
  const [suspensionData, setSuspensionData]                 = useState<{ reason?: string | null; requirements?: string[] } | null>(null);
  // ── Llamada entrante con app abierta ─────────────────────────────
  // El CallManager es la única fuente de verdad.
  // Aquí solo guardamos el payload para mostrar el overlay.
  // NO hacemos router.push simultáneo — el overlay se encarga de navegar.
  const [incomingCall, setIncomingCall] = useState<IncomingCallPayload | null>(null);

  // Guard anti-duplicado: evita procesar el mismo callId dos veces
  // (receivedSub + responseSub + PushKit pueden dispararse juntos)
  const lastHandledCallId = useRef<string | null>(null);
  const lastHandledCallTs = useRef<number>(0);
  const CALL_DEDUP_MS = 8000;
  // Anti-duplicado para consumePendingCall en AppState (background → foreground)
  const isProcessingCallRef = useRef<boolean>(false);

  /** Punto de entrada único para cualquier llamada entrante */
  const handleIncomingCall = useCallback((payload: IncomingCallPayload) => {
    const { callId } = payload;
    if (!callId) return;
    const now = Date.now();
    if (callId === lastHandledCallId.current && now - lastHandledCallTs.current < CALL_DEDUP_MS) return;
    lastHandledCallId.current = callId;
    lastHandledCallTs.current = now;

    // Registrar en el CallManager (fuente de verdad)
    callManager.registerIncoming(payload);

    // Añadir al historial de campanita
    addNotification({
      type: 'call',
      title: `📞 Llamada de ${payload.callerName}`,
      body: payload.callType === 'video' ? 'Videollamada entrante' : 'Llamada de voz entrante',
      chatId:       payload.chatId,
      callId:       payload.callId,
      targetUserId: payload.targetUserId,
      callType:     payload.callType as 'audio' | 'video',
    });

    // Mostrar overlay (el overlay navega cuando el usuario acepta)
    setIncomingCall(payload);
  }, []);
  const notifCleanup    = useRef<(() => void) | null>(null);
  const pushTokenCleanup = useRef<(() => void) | null>(null);
  const pushCallCleanup  = useRef<(() => void) | null>(null);
  const presenceCleanup = useRef<(() => void) | null>(null);
  // Reintentar registro al volver a primer plano: un token puede rotar mientras
  // la aplicación está cerrada y dejar ese teléfono sin notificaciones.
  const lastPushRegistrationAt = useRef(0);
  // Ref que se establece inmediatamente al autenticar (sin el delay de 15s)
  // para que el AppState listener pueda procesar llamadas pendientes al instante
  const userIdRef = useRef<string | null>(null);
  const pathname = usePathname();
  const sessionManager = SessionManager.getInstance();
  const lastBlockedMoneyRoute = useRef<string | null>(null);

  const openChatFromNotification = useCallback(async (chatId: string, messageId?: string): Promise<boolean> => {
    if (!MONEY_OPERATIONS_ENABLED) {
      try {
        if (await chatAPI.isDjangue(chatId)) {
          showMoneyUnavailableAlert();
          return false;
        }
      } catch {
        showMoneyUnavailableAlert();
        return false;
      }
    }
    router.push({
      pathname: '/chat/[id]',
      params: { id: chatId, ...(messageId ? { messageId } : {}) },
    });
    return true;
  }, []);

  useEffect(() => {
    if (MONEY_OPERATIONS_ENABLED || !isBlockedMoneyRoute(pathname)) {
      lastBlockedMoneyRoute.current = null;
      return;
    }
    if (lastBlockedMoneyRoute.current === pathname) return;
    lastBlockedMoneyRoute.current = pathname;
    showMoneyUnavailableAlert();
    setTimeout(() => {
      if (router.canGoBack()) router.back();
      else router.replace('/(tabs)' as any);
    }, 0);
  }, [pathname]);

  const unauthorizedCooldown = useRef(false);
  // Invitaciones a llamada de grupo ya avisadas: el SSE reconecta y no se
  // quiere un Alert por cada reconexion ni dos seguidos de la misma sala.
  const grupoInvitadoRef = useRef<Record<string, number>>({});

  // ── Android: registrar listener de llamadas FCM INMEDIATAMENTE ──────────
  // No esperar a globalUserId ni a los delays de inicio. Si FCM llega antes
  // de que el usuario esté autenticado en JS, el overlay igualmente se muestra.
  useEffect(() => {
    if (Platform.OS !== 'android') return;
    let callSub: any = null;
    try {
      const { NativeModules, NativeEventEmitter } = require('react-native');
      if (NativeModules.EGChatCallModule) {
        const callEmitter = new NativeEventEmitter(NativeModules.EGChatCallModule);
        callSub = callEmitter.addListener('EGChatIncomingCall', (callData: any) => {
          const rawOffer = callData?.offer;
          let parsedOffer = rawOffer;
          if (typeof rawOffer === 'string' && rawOffer.length > 0) {
            try { parsedOffer = JSON.parse(rawOffer); } catch { parsedOffer = undefined; }
          }
          handleIncomingCall({
            callId:       callData.callId,
            callerName:   callData.callerName || 'EGCHAT',
            callerAvatar: callData.callerAvatar || '',
            callType:     callData.callType || 'audio',
            offer:        parsedOffer,
          });
        });
      }
    } catch (e) {
      console.warn('[Android] Error registrando listener de llamadas FCM early:', e);
    }
    return () => { try { callSub?.remove(); } catch {} };
  }, [handleIncomingCall]);

  // ── Modo inmersivo Android — oculta barra de navegación ──────────
  useEffect(() => {
    if (Platform.OS !== 'android') return;
    const setImmersive = () => {
      NavigationBar.setVisibilityAsync('hidden');
      NavigationBar.setBehaviorAsync('inset-swipe');
    };
    setImmersive();
    // Reactivar cuando la app vuelve al primer plano
    const sub = AppState.addEventListener('change', state => {
      if (state === 'active') setImmersive();
    });
    return () => sub.remove();
  }, []);

  // Comprobar OTA al arrancar — descarga en segundo plano y aplica al próximo inicio
  useEffect(() => {
    if (!Updates.isEnabled) return;
    (async () => {
      try {
        const check = await Updates.checkForUpdateAsync();
        if (check.isAvailable) {
          await Updates.fetchUpdateAsync();
          // No forzar reinicio: se aplica en el próximo arranque en frío
        }
      } catch { /* sin red o en desarrollo: ignorar */ }
    })();
  }, []);

  // Mantener todos los dispositivos del usuario registrados. No se solicita
  // permiso de nuevo si ya fue concedido; solo se reenvía el token vigente.
  useEffect(() => {
    if (!globalUserId || Platform.OS === 'web') return;

    const registerCurrentPushToken = () => {
      const now = Date.now();
      // Evita llamadas repetidas al alternar rápidamente entre apps.
      if (now - lastPushRegistrationAt.current < 60_000) return;
      lastPushRegistrationAt.current = now;
      registerForPushNotifications().catch(error =>
        console.warn('[Push] No se pudo renovar el registro del dispositivo:', error)
      );
    };

    registerCurrentPushToken();
    const subscription = AppState.addEventListener('change', state => {
      if (state === 'active') registerCurrentPushToken();
    });
    return () => subscription.remove();
  }, [globalUserId]);

  // ── Reenviar el answer que no llegó al servidor ──────────────────────
  // iOS suspende la app justo después de contestar en CallKit; si el POST del
  // answer se perdió, el llamante sigue sonando aunque aquí la llamada esté
  // aceptada. Al volver a primer plano se reintenta una sola vez por ciclo.
  useEffect(() => {
    let mounted = true;
    const flush = async () => {
      if (!mounted) return;
      await callManager.flushPendingAnswer().catch(() => {});
      if (Platform.OS !== 'ios' || !userIdRef.current) return;
      // El usuario contestó en la pantalla de CallKit con el JavaScript dormido.
      try {
        const answered = await NativeCallKit.consumePendingAnsweredCall();
        if (!answered || !mounted) return;
        const session = callManager.session;
        // La marca nativa se conserva incluso cuando el listener JS existía:
        // iOS puede haberlo suspendido entre pulsar "Aceptar" y recibir el
        // evento. Si la sesión ya está en memoria, reintentar acceptCall es
        // seguro e idempotente y garantiza que llegue POST /api/call/answer.
        if (session && session.callId === answered) {
          await callManager.acceptCall();
          return;
        }
        if (await callManager.adoptIncomingCall(answered)) await callManager.acceptCall();
      } catch { /* la llamada ya caducó o no hay sesión que recuperar */ }
    };
    flush().catch(() => {});
    const sub = AppState.addEventListener('change', state => {
      if (state === 'active') flush().catch(() => {});
    });
    // Con arranque frío desde un VoIP push este efecto corre antes de autenticar
    // y el AppState ya está 'active', así que no vuelve a dispararse: sin el
    // reintento la respuesta contestada en CallKit se queda guardada y el
    // llamante sigue sonando.
    let attempts = 0;
    const retry = setInterval(() => {
      if (!mounted || ++attempts >= 15) { clearInterval(retry); return; }
      if (!userIdRef.current) return;
      clearInterval(retry);
      flush().catch(() => {});
    }, 4000);
    return () => { mounted = false; sub.remove(); clearInterval(retry); };
  }, []);

  // ── Compartir desde otras apps (iOS y Android) ──────────────────────────
  // Al arrancar, al volver al primer plano o al recibir la señal nativa, se
  // consume el contenido: si la extensión ya trae chat destino se abre ese
  // chat; si no, el selector. El contenido queda en AsyncStorage para que la
  // pantalla destino lo envíe.
  useEffect(() => {
    if (Platform.OS === 'web' || !globalUserId) return;
    let mounted = true;
    let routing = false;

    const routeSharedContent = async () => {
      if (routing) return;
      routing = true;
      try {
        const { ShareExtension } = await import('../src/native/ShareExtension');
        const content = await ShareExtension.getSharedContent();
        if (!mounted || !content) return;
        await AsyncStorage.setItem('egchat_pending_share', JSON.stringify(content));
        const targetChatId = (content as any).targetChatId;
        if (targetChatId) {
          const opened = await openChatFromNotification(targetChatId);
          if (!opened) await AsyncStorage.removeItem('egchat_pending_share');
        } else {
          router.push('/share-picker' as any);
        }
      } catch { /* módulo no disponible en este build */ }
      finally { routing = false; }
    };

    routeSharedContent();
    const { ShareExtension } = require('../src/native/ShareExtension');
    const unsub = ShareExtension.onShared(() => { routeSharedContent(); });
    const sub = AppState.addEventListener('change', (state) => {
      if (state === 'active') routeSharedContent();
    });

    return () => { mounted = false; unsub(); sub.remove(); };
  }, [globalUserId, openChatFromNotification]);

  // ── Llamadas pendientes cuando la app vuelve del background (Android) ──
  // Cuando el usuario acepta desde la notificación con la app en background
  // (no cerrada), consumePendingCall() ya corrió en el init inicial y no se
  // vuelve a llamar. Este efecto lo llama cada vez que la app vuelve al foreground.
  useEffect(() => {
    if (Platform.OS !== 'android') return;

    const sub = AppState.addEventListener('change', async (state) => {
      if (state !== 'active') return;

      // Anti-duplicado: no procesar si ya estamos en ello
      if (isProcessingCallRef.current) return;
      // Usar userIdRef (se establece inmediatamente al autenticar, sin el delay de 15s)
      if (!userIdRef.current) return;

      isProcessingCallRef.current = true;

      try {
        // Intentar consumir una llamada pendiente guardada por FCM/nativo
        const pending = await consumePendingCall();
        if (pending) {
          callManager.registerIncoming({
            callId:       pending.callId,
            callerName:   pending.callerName,
            callerAvatar: pending.callerAvatar || '',
            callType:     pending.callType || 'audio',
            offer:        pending.offer ?? undefined,
          });
          addNotification({
            type: 'call',
            title: `📞 Llamada entrante de ${pending.callerName}`,
            body: pending.callType === 'video' ? 'Videollamada entrante' : 'Llamada de voz entrante',
            chatId: undefined,
          });
          router.push({ pathname: '/call/[callId]', params: {
            callId:       pending.callId,
            targetName:   pending.callerName,
            targetAvatar: pending.callerAvatar || '',
            callType:     pending.callType || 'audio',
            role:         'callee',
            offer:        pending.offer ? JSON.stringify(pending.offer) : undefined,
            autoAccept:   '1',
          }} as any);
        } else {
          // No había pending call — comprobar si hay una acción pendiente del
          // botón de notificación (el usuario pulsó "Aceptar" con la app en background)
          const raw = await NativeCallKit.getAndClearPendingCallAction();
          if (raw) {
            try {
              const { action } = JSON.parse(raw) as { action: string; callId: string };
              if (action === 'answer') {
                // Reintentar consumePendingCall — puede que llegara justo ahora
                const stillPending = await consumePendingCall();
                if (stillPending) {
                  callManager.registerIncoming({
                    callId:       stillPending.callId,
                    callerName:   stillPending.callerName,
                    callerAvatar: stillPending.callerAvatar || '',
                    callType:     stillPending.callType || 'audio',
                    offer:        stillPending.offer ?? undefined,
                  });
                  addNotification({
                    type: 'call',
                    title: `📞 Llamada entrante de ${stillPending.callerName}`,
                    body: stillPending.callType === 'video' ? 'Videollamada entrante' : 'Llamada de voz entrante',
                    chatId: undefined,
                  });
                  router.push({ pathname: '/call/[callId]', params: {
                    callId:       stillPending.callId,
                    targetName:   stillPending.callerName,
                    targetAvatar: stillPending.callerAvatar || '',
                    callType:     stillPending.callType || 'audio',
                    role:         'callee',
                    offer:        stillPending.offer ? JSON.stringify(stillPending.offer) : undefined,
                    autoAccept:   '1',
                  }} as any);
                }
              }
            } catch { /* JSON inválido — ignorar */ }
          }
        }
      } catch { /* silencioso */ } finally {
        // Pequeño delay antes de liberar el lock para evitar doble disparo
        setTimeout(() => { isProcessingCallRef.current = false; }, 300);
      }
    });

    return () => sub.remove();
  }, []); // sin dependencias — usa userIdRef que es un ref, no estado reactivo

  useEffect(() => {
    setUnauthorizedHandler(async () => {
      // Evitar múltiples disparos en cascada (por ejemplo, varias peticiones
      // fallando al mismo tiempo cuando el servidor Render se está despertando)
      if (unauthorizedCooldown.current) return;

      // Verificar que realmente no hay token válido antes de redirigir
      const token = await getToken().catch(() => null);
      if (!token) {
        // Sin token → ir a welcome screen
        router.replace('/welcome');
        return;
      }

      // Hay token → puede ser un 401 transitorio (Render cold start).
      // Esperar 4 segundos y verificar de nuevo antes de desconectar.
      unauthorizedCooldown.current = true;
      setTimeout(async () => {
        unauthorizedCooldown.current = false;
        try {
          const stillValid = await getToken().catch(() => null);
          if (!stillValid) {
            router.replace('/welcome');
          }
          // Si el token sigue ahí, ignorar el 401 — fue transitorio
        } catch {
          // Error al verificar → no desconectar
        }
      }, 4000);
    });
  }, []);

  // SSE — solo conecta cuando hay userId
  useChatStream(globalUserId, useCallback((event: any) => {
    if (!globalUserId) return;

    // Eventos de MiTaxi (posición, cambio de estado, cancelación, viaje nuevo):
    // se reparten en local a las pantallas del taxi que estén abiertas.
    if (event.type === 'taxi_ride') {
      emitRealtime(event);
      return;
    }

    // Nuevo mensaje → añadir notificación a la campanita
    if (event.type === 'new_message' && event.message && event.message.sender_id !== globalUserId) {
      const msg = event.message;
      addNotification({
        type: 'message',
        title: msg.sender?.full_name || msg.senderName || tr('xtNuevoMensaje'),
        body: msg.type === 'image' ? '📷 Foto' :
              msg.type === 'audio' ? '🎤 Audio' :
              msg.type === 'video' ? '🎬 Video' :
              msg.text || tr('xtNuevoMensaje'),
        chatId: event.chatId,
      });
    }

    // Transferencia recibida (legacy) → notificación en campanita
    if (event.type === 'transfer_received') {
      const amount = event.amount ?? 0;
      const sender = event.senderName || tr('setUser');
      addNotification({
        type: 'message',
        title: '💸 Transferencia recibida',
        body: `${sender} te ha enviado ${amount.toLocaleString()} XAF`,
        chatId: undefined,
      });
    }

    // Transferencia pendiente → mostrar modal Recibir/Cancelar
    if (MONEY_OPERATIONS_ENABLED && event.type === 'transfer_pending') {
      setIncomingTransfer({
        transferId: event.transferId!,
        amount:     event.amount ?? 0,
        senderName: event.senderName || tr('setUser'),
        concept:    event.concept ?? null,
        expiresAt:  event.expiresAt,
      });
    }

    // SSE reconectado → recuperar si hay transferencias pendientes sin atender
    // (el usuario estaba offline cuando llegó el evento transfer_pending)
    if (MONEY_OPERATIONS_ENABLED && event.type === 'connected') {
      walletAPI.getPendingTransfers().then(res => {
        const incoming = (res.transfers || []).find(
          t => t.direction === 'incoming' && !t.isExpired,
        );
        if (incoming) {
          setIncomingTransfer({
            transferId: incoming.id,
            amount:     incoming.amount,
            senderName: incoming.senderName,
            concept:    incoming.concept ?? null,
            expiresAt:  incoming.expiresAt,
          });
        }
      }).catch(() => {});
    }

    // Saldo actualizado (remitente o receptor tras aceptar) → actualizar balance global
    if (event.type === 'wallet_updated' && event.balance != null) {
      setGlobalWalletBalance(event.balance);
    }

    // Transferencia aceptada → notificación al remitente
    if (event.type === 'transfer_accepted') {
      const amount = event.amount ?? 0;
      const who = event.recipientName ? `${event.recipientName} aceptó` : 'Aceptaron';
      addNotification({
        type: 'message',
        title: '✅ Transferencia aceptada',
        body: `${who} tu transferencia de ${amount.toLocaleString()} XAF`,
        chatId: undefined,
      });
    }

    // Transferencia cancelada → notificación al remitente + devolver saldo
    if (event.type === 'transfer_cancelled') {
      const amount = event.amount ?? 0;
      if (event.balance != null) setGlobalWalletBalance(event.balance);
      const who = event.cancellerName ? `${event.cancellerName} rechazó` : 'Rechazaron';
      addNotification({
        type: 'message',
        title: '❌ Transferencia rechazada',
        body: `${who} tu transferencia de ${amount.toLocaleString()} XAF. El dinero fue devuelto.`,
        chatId: undefined,
      });
    }

    if (event.type === 'sync_message' && event.chatId) {
      handleSyncMessage(event, { onNewMessage: () => {}, onChatUpdated: () => {} });
    }
    if (event.type === 'session_revoked') {
      handleSessionRevoked(event, () =>
        Alert.alert(tr('setSessionClosed'), 'Tu sesión fue cerrada desde otro dispositivo.',
          [{ text: 'OK', onPress: () => router.replace('/welcome') }]),
      );
    }
    // Llamada aceptada por el receptor — notificar al caller inmediatamente
    // sin esperar el siguiente ciclo de polling
    if (event.type === 'call_answered' && event.callId) {
      callManager.onCallAnsweredSSE(event.callId);
    }
    // Llamada terminada/rechazada por la otra parte
    if (event.type === 'call_ended' && event.callId) {
      callManager.onCallEndedSSE(event.callId);
    }

    // Cuenta inhabilitada por soporte técnico
    if (event.type === 'account_suspended') {
      setSuspensionData({
        reason: event.reason,
        requirements: event.requirements || [],
      });
    }

    // Alguien del grupo empezo una llamada grupal → ofrecer unirse.
    // El roomId que llega ya es canonico: la app lo reenvia tal cual.
    if (event.type === 'group_call_invited' && event.roomId) {
      const sala = String(event.roomId);
      if (pathname === '/group-call') return;
      const ahora = Date.now();
      if (ahora - (grupoInvitadoRef.current[sala] || 0) < 120000) return;
      grupoInvitadoRef.current[sala] = ahora;
      const quien = event.name || tr('chtGcAlguien');
      Alert.alert(
        tr('chtGcLlamadaGrupal'),
        `${quien} ${tr('chtGcTeInvita')}`,
        [
          { text: tr('chtGcAhoraNo'), style: 'cancel' },
          {
            text: tr('chtGcUnirse'),
            onPress: () => router.push({
              pathname: '/group-call',
              params: { groupId: sala, callType: event.callType === 'video' ? 'video' : 'audio' },
            } as any),
          },
        ],
      );
    }

    // Directo iniciado por un contacto → notificación en campanita + banner
    if (event.type === 'new_live' && event.liveId) {
      const hostName = event.hostName || event.name || tr('xtTuContacto');
      // Añadir a la campanita
      addNotification({
        type: 'live',
        title: `🔴 ${hostName} está en directo`,
        body: 'Toca para unirte al directo',
        targetUserId: event.userId || event.hostId,
        liveId: event.liveId,
      });
    }
  }, [globalUserId, pathname]));

  // ── Polling de llamadas entrantes (fallback cuando VoIP push falla) ──────
  // Cuando el token APNs es de sandbox y el servidor usa producción,
  // el VoIP push no llega. Este polling detecta llamadas aunque la app esté abierta.
  useEffect(() => {
    if (!globalUserId || Platform.OS !== 'ios') return;
    let lastCallId: string | null = null;

    const checkIncoming = async () => {
      try {
        const { callAPI } = await import('../src/api');
        const calls = await callAPI.incoming(globalUserId);
        if (!Array.isArray(calls) || calls.length === 0) {
          lastCallId = null;
          return;
        }
        const call = calls[0];
        const callId = call.callId || call.call_id;
        if (!callId || callId === lastCallId) return;
        // Evitar duplicados con VoIP push
        if (callManager.session?.callId === callId) return;
        if (callManager.isActive) return;
        lastCallId = callId;
        const rawOffer = call.offer;
        let parsedOffer = rawOffer;
        if (typeof rawOffer === 'string') {
          try { parsedOffer = JSON.parse(rawOffer); } catch { parsedOffer = undefined; }
        }
        handleIncomingCall({
          callId,
          callerName:   call.callerName || call.caller_name || tr('setUser'),
          callerAvatar: call.callerAvatar || call.caller_avatar || '',
          callType:     call.type || call.callType || 'audio',
          offer:        parsedOffer,
        });
      } catch { /* silencioso */ }
    };

    const interval = setInterval(checkIncoming, 2000);
    return () => clearInterval(interval);
  }, [globalUserId, handleIncomingCall]);

  useEffect(() => {
    let mounted = true;

    // Timeout de seguridad — máx 6s para quitar overlay
    const safetyTimer = setTimeout(() => {
      if (mounted) setChecking(false);
    }, 6000);

    const loadCachedSessionUser = async () => {
      try {
        return await sessionManager.getUser();
      } catch {
        return null;
      }
    };

    // ── Capturar lastNotificationResponse ANTES de cualquier delay ──────
    // Si el usuario tapó una notificación que lanzó la app desde cero,
    // la respuesta solo está disponible durante unos ms tras el mount.
    // Capturarla aquí y procesarla una vez el router esté listo.
    let pendingLastResp: Awaited<ReturnType<typeof Notifications.getLastNotificationResponseAsync>> | null = null;
    Notifications.getLastNotificationResponseAsync().then(r => {
      pendingLastResp = r ?? null;
    }).catch(() => {});

    const init = async () => {
      try {
        if (Platform.OS === 'ios') {
          Audio.setAudioModeAsync({
            allowsRecordingIOS: false,
            playsInSilentModeIOS: true,
            shouldDuckAndroid: true,
            playThroughEarpieceAndroid: false,
            staysActiveInBackground: true,
          }).catch(() => {});
        }

        const isAuth = await authAPI.isAuthenticated();
        const isAuthRoute = isAuthPath(pathname);

        // Si estamos en welcome O en el index (que redirige a welcome),
        // NO hacer nada — esperar a que welcome navegue sola al login
        if (isWelcomePath(pathname) || pathname === '/' || pathname === '/index') {
          setChecking(false);
          return;
        }

        if (!isAuth) {
          if (mounted) {
            setChecking(false);
            if (!isAuthRoute) router.replace('/welcome');
          }
          return;
        }

        const cachedUser = await loadCachedSessionUser();
        if (cachedUser?.id && mounted) {
          setChecking(false);
          // No redirigir a tabs si el usuario está intencionalmente añadiendo cuenta
          const addingAccount = await AsyncStorage.getItem('egchat_adding_account').catch(() => null);
          if (isAuthRoute && addingAccount !== '1') {
            router.replace('/(tabs)');
          }
        }

        const authTimeout = new Promise<never>((_, reject) => {
          setTimeout(() => reject(new Error('AUTH_STARTUP_TIMEOUT')), 5000);
        });

        let me: any = null;
        try {
          me = await Promise.race([authAPI.me(), authTimeout]);
        } catch (e) {
          if (cachedUser?.id) {
            me = cachedUser;
            console.warn('[Startup auth fallback] using cached session user');
          } else {
            throw e;
          }
        }

        if (!me?.id) {
          await clearToken();
          if (mounted) {
            setChecking(false);
            if (!isAuthRoute) router.replace('/welcome');
          }
          return;
        }

        if (mounted) {
          setChecking(false);
          // No redirigir a tabs si el usuario está intencionalmente añadiendo cuenta
          const addingAccount = await AsyncStorage.getItem('egchat_adding_account').catch(() => null);
          if ((isAuthRoute && addingAccount !== '1') || (isRootPath(pathname) && !isWelcomePath(pathname))) {
            router.replace('/(tabs)');
          }
        }

        // Servicios en background — no bloquean UI
        try {
          if (!me?.id || !mounted) return;

          // Si el PIN de la cuenta se borró en el servidor, la copia de este
          // teléfono se va con él: nadie sigue entrando con el PIN viejo.
          walletPIN.syncWithServer().catch(() => {});

          // ── Android: listener de llamadas FCM ya registrado en useEffect dedicado (early) ──
          // No re-registrar aquí para evitar duplicados

          // ── iOS VoIP PushKit — registrar listener INMEDIATAMENTE ──────────
          if (Platform.OS === 'ios') {
            try {
              // Escuchar cuando el usuario acepta desde la pantalla nativa de CallKit
              // Esto ocurre cuando la app estaba cerrada y CallKit muestra la UI del sistema
              const unsubCallKitAnswer = NativeCallKit.onAnswer((answeredCallId) => {
                const navigateAccepted = (session: NonNullable<typeof callManager.session>) => {
                  router.push({ pathname: '/call/[callId]', params: {
                    callId:       session.callId,
                    targetName:   session.targetName || '',
                    targetAvatar: session.targetAvatar || '',
                    callType:     session.callType || 'audio',
                    role:         'callee',
                    offer:        session.offer ? JSON.stringify(session.offer) : undefined,
                    autoAccept:   '1',
                  }} as any);
                };
                // Reintentar hasta que la sesión esté disponible. Con la app
                // arrancando en frío (PushKit → JS), la sesión puede tardar
                // varios segundos: 8×300ms (2.4s) no alcanzaba y la llamada
                // quedaba sonando sin navegar a la pantalla.
                const tryNavigate = async (retries = 16) => {
                  const session = callManager.session;
                  if (session && (!answeredCallId || session.callId === answeredCallId)) {
                    navigateAccepted(session);
                    return;
                  }
                  if (session && answeredCallId && session.callId !== answeredCallId) {
                    // Se contestó en CallKit una llamada distinta de la que la
                    // app tiene en memoria: usar la del usuario.
                    if (await callManager.adoptIncomingCall(answeredCallId)) {
                      const adopted = callManager.session;
                      if (adopted) navigateAccepted(adopted);
                    }
                    return;
                  }
                  if (retries > 0) {
                    setTimeout(() => { tryNavigate(retries - 1).catch(() => {}); }, 500);
                    return;
                  }
                  // Sin sesión tras ~8s: recuperarla del servidor antes de rendirse.
                  // Si esto fallara, la llamada quedaría colgada para siempre.
                  if (answeredCallId) {
                    if (await callManager.adoptIncomingCall(answeredCallId)) {
                      const adopted = callManager.session;
                      if (adopted) navigateAccepted(adopted);
                    }
                  }
                };
                tryNavigate().catch(() => {});
              });
              const unsubCallKitReject = NativeCallKit.onReject((_callId) => {
                callManager.rejectCall().catch(() => {});
              });
              const unsubCallKitEnd = NativeCallKit.onEnd((_callId) => {
                if (callManager.session) callManager.endCall().catch(() => {});
              });
              // Guardar cleanup
              const prevCleanupVoip = presenceCleanup.current;
              presenceCleanup.current = () => {
                prevCleanupVoip?.();
                unsubCallKitAnswer();
                unsubCallKitReject();
                unsubCallKitEnd();
              };
            } catch (e) {
              console.warn('[iOS] Error registrando listeners CallKit:', e);
            }
          }
          // PushKit despierta la app en background antes de que el JS esté listo.
          // El módulo nativo encola el evento y lo entrega en cuanto hay un listener.
          // DEBE registrarse aquí, sin ningún delay, para no perder llamadas con
          // la app cerrada/suspendida.
          if (Platform.OS === 'ios') {
            try {
              const enableVoip = process.env.EXPO_PUBLIC_ENABLE_VOIP !== '0';
              if (enableVoip) {
                // FIX: registrar onTokenUpdated AQUÍ junto al register(),
                // no en el bloque tardío de callListenerTimer. Si el token llega
                // antes de que ese timer se ejecute, se perdía y el servidor no
                // tenía el token VoIP → nunca enviaba VoIP push → no había CallKit UI.
                pushTokenCleanup.current = PushKit.onTokenUpdated(async (voipToken) => {
                  try {
                    const { syncVoIPTokenWithServer } = await import('../src/notifications');
                    await syncVoIPTokenWithServer(voipToken);
                    if (__DEV__) console.log('[PushKit] Token VoIP sincronizado con servidor:', voipToken.slice(-8));
                  } catch (e) {
                    console.warn('[PushKit] Error sincronizando token VoIP:', e);
                  }
                });
                PushKit.register();
                // El token puede haberse generado durante el arranque nativo,
                // antes de que el listener JS existiera. Sincronizarlo también
                // por lectura directa para no perder llamadas en background.
                // Intentar inmediatamente y también con delay por si el token tarda.
                const syncCachedVoipToken = async () => {
                  const cachedVoipToken = await PushKit.getCurrentVoIPToken();
                  if (cachedVoipToken) {
                    const { syncVoIPTokenWithServer } = await import('../src/notifications');
                    await syncVoIPTokenWithServer(cachedVoipToken);
                    console.log('[PushKit] Token VoIP cacheado sincronizado:', cachedVoipToken.slice(-8));
                  } else {
                    console.log('[PushKit] No hay token VoIP cacheado aún');
                  }
                };
                syncCachedVoipToken().catch(() => {});
                // Reintentar a los 3s y 8s por si el token tarda en generarse
                setTimeout(() => syncCachedVoipToken().catch(() => {}), 3000);
                setTimeout(() => syncCachedVoipToken().catch(() => {}), 8000);
                pushCallCleanup.current = PushKit.onIncomingCall((callData) => {
                  // Si es un aviso de fin/respuesta (no una llamada entrante), se
                  // despacha al handler correspondiente y se para aquí.
                  const notifType = (callData as any).notificationType;
                  if (notifType === 'call_answered' || notifType === 'call_ended') {
                    const endedCallId = callData.callId;
                    if (!endedCallId) return;
                    console.log(`[PushKit] VoIP ${notifType} recibido para callId:`, endedCallId);
                    if (notifType === 'call_answered') callManager.onCallAnsweredSSE(endedCallId);
                    else callManager.onCallEndedSSE(endedCallId);
                    return;
                  }
                  // Punto de entrada único — no duplicar con router.push aquí
                  const rawOffer = (callData as any).offer;
                  let parsedOffer = rawOffer;
                  if (typeof rawOffer === 'string') {
                    try { parsedOffer = JSON.parse(rawOffer); } catch { parsedOffer = undefined; }
                  }
                  handleIncomingCall({
                    callId:       callData.callId,
                    callerName:   callData.callerName,
                    callerAvatar: (callData as any).callerAvatar || '',
                    callType:     callData.callType || 'audio',
                    offer:        parsedOffer,
                  });
                });
              }
            } catch (e) {
              console.warn('[PushKit early init skipped]', e);
            }
          }

          // ── Llamada pendiente (app estaba cerrada cuando llegó la llamada) ──
          // Se comprueba con pequeño retry para asegurar que el router ya está montado.
          if (Platform.OS === 'android') {
            const navigatePendingCall = async (retries = 8) => {
              for (let i = 0; i < retries; i++) {
                try {
                  const pending = await consumePendingCall();
                  if (!pending || !mounted) return;
                  // Registrar en CallManager y navegar directamente
                  // (no hay overlay posible — la app acaba de abrirse desde cero)
                  callManager.registerIncoming({
                    callId:       pending.callId,
                    callerName:   pending.callerName,
                    callerAvatar: pending.callerAvatar || '',
                    callType:     pending.callType || 'audio',
                    offer:        pending.offer ?? undefined,
                  });
                  addNotification({
                    type: 'call',
                    title: `📞 Llamada entrante de ${pending.callerName}`,
                    body: pending.callType === 'video' ? 'Videollamada entrante' : 'Llamada de voz entrante',
                    chatId: undefined,
                  });
                  router.push({ pathname: '/call/[callId]', params: {
                    callId:      pending.callId,
                    targetName:  pending.callerName,
                    targetAvatar: pending.callerAvatar || '',
                    callType:    pending.callType || 'audio',
                    role:        'callee',
                    offer:       pending.offer ? JSON.stringify(pending.offer) : undefined,
                    autoAccept:  pending.action === 'answer' ? '1' : undefined,
                  }} as any);
                  return;
                } catch {
                  // router no listo aún — esperar 600ms y reintentar (dispositivos lentos)
                  await new Promise(r => setTimeout(r, 600));
                }
              }
            };
            navigatePendingCall().catch(() => {});

            // ── FIX C1: acción pendiente del botón de notificación ───────────
            // Cuando el usuario pulsó "Aceptar"/"Rechazar" con la app terminada,
            // CallActionReceiver guardó la acción en SharedPreferences porque
            // EGChatCallModule.instance era null. Ahora JS está montado: consumirla.
            const consumePendingAction = async () => {
              try {
                const raw = await NativeCallKit.getAndClearPendingCallAction();
                if (!raw || !mounted) return;
                const { action, callId } = JSON.parse(raw) as { action: string; callId: string };
                if (!action || !callId) return;

                if (action === 'reject' || action === 'end') {
                  // Rechazó desde la notificación → asegurarnos de que el servidor
                  // recibe el reject aunque JS no haya procesado la llamada antes.
                  const { callAPI } = await import('../src/api');
                  callAPI.reject(callId).catch(() => {});
                  return;
                }

                if (action === 'answer') {
                  // El usuario quiso aceptar → si hay pending call, navegar a ella.
                  // consumePendingCall() ya fue llamado arriba; si devolvió datos,
                  // ya estamos navegando. Si no (TTL expiró), informar al usuario.
                  const stillPending = await consumePendingCall();
                  if (stillPending && mounted) {
                    callManager.registerIncoming({
                      callId:       stillPending.callId,
                      callerName:   stillPending.callerName,
                      callerAvatar: stillPending.callerAvatar || '',
                      callType:     stillPending.callType || 'audio',
                      offer:        stillPending.offer ?? undefined,
                    });
                    router.push({ pathname: '/call/[callId]', params: {
                      callId:       stillPending.callId,
                      targetName:   stillPending.callerName,
                      targetAvatar: stillPending.callerAvatar || '',
                      callType:     stillPending.callType || 'audio',
                      role:         'callee',
                      offer:        stillPending.offer ? JSON.stringify(stillPending.offer) : undefined,
                      autoAccept:   '1',
                    }} as any);
                  }
                  // Si ya expiró, no hacer nada — la llamada terminó
                }
              } catch { /* silencioso */ }
            };
            consumePendingAction().catch(() => {});
          }

          // En equipos Android de gama media/baja, iniciar SSE, presencia y
          // notificaciones durante los primeros segundos satura el hilo JS y
          // hace que las transiciones parezcan bloqueadas. La interfaz ya está
          // lista con la sesión/cache local, así que estos servicios se inician
          // después de que el usuario pueda navegar con fluidez.
          const androidBackgroundDelay = Platform.OS === 'android' ? 15000 : 0;
          // Establecer userIdRef INMEDIATAMENTE para que el AppState listener
          // procese llamadas pendientes sin esperar el delay de 15s
          userIdRef.current = String(me.id);
          const realtimeStartTimer = setTimeout(() => {
            if (mounted) setGlobalUserId(String(me.id));
          }, androidBackgroundDelay);

          // La geolocalización puede ser costosa en Android: se difiere para
          // que la primera pantalla sea interactiva antes de solicitarla.
          const locationTimer = setTimeout(() => {
            initializeLocation().catch((error) => {
              console.error('[APP] Error inicializando ubicación:', error);
            });
          }, Platform.OS === 'android' ? 20000 : 2500);

          // Refrescar clima cada 10 minutos
          const weatherRefreshInterval = setInterval(() => {
            console.log('[APP] Refrescando clima...');
            fetchWeatherIfStale().catch(() => {});
          }, 10 * 60 * 1000); // 10 minutos

          // Iniciar keep-alive ahora que el usuario está autenticado
          startKeepAlive();

          const presenceStartTimer = setTimeout(() => {
            presenceCleanup.current?.();
            presenceCleanup.current = trackUserPresence(me.id);
          }, androidBackgroundDelay);

          const { getToken, getApiBase } = await import('../src/api');
          const getB = () => getApiBase();
          const getT = () => getToken();

          // Heartbeat
          const hb = () => getT().then(t =>
            fetch(`${getB()}/api/auth/heartbeat`, { method: 'POST', headers: { Authorization: `Bearer ${t}` } })
          ).catch(() => {});
          setTimeout(hb, androidBackgroundDelay);
          const hbTimer = setInterval(hb, 60000);

          // Sesiones — no competir con la primera navegación en Android.
          const registerSessionTimer = setTimeout(
            () => registerSession().catch(() => {}),
            Platform.OS === 'android' ? 22000 : 8000,
          );
          const sessTimer = setInterval(() => heartbeatSession().catch(() => {}), 10 * 60 * 1000);

          // Notificaciones — el registro de llamadas es INMEDIATO para no perder
          // llamadas entrantes. El resto de servicios se difieren para no bloquear la UI.
          if (Platform.OS !== 'web') {
            // Las llamadas entrantes necesitan que los listeners estén listos en < 2s.
            // Separamos el init de push/llamadas (crítico, 2s) del resto (no crítico, 25s).
            const callListenerTimer = setTimeout(async () => {
              if (!mounted) return;
              try {
                const enablePush = true;
                const enableVoip = process.env.EXPO_PUBLIC_ENABLE_VOIP !== '0';

                if (enablePush) {
                  await registerForPushNotifications().catch(() => null);
                }

                if (enableVoip) {
                  try {
                    // iOS: PushKit y su listener ya están activos inmediatamente
                    // al autenticarse. No volver a asignarlo aquí: reemplazarlo
                    // haría posible perder el token que llega durante el arranque.
                    if (Platform.OS === 'ios') {
                      // El registro temprano mantiene el listener de iOS.
                    } else {
                      // Android / otras plataformas: registrar todo aquí
                      PushKit.register();
                      pushTokenCleanup.current = PushKit.onTokenUpdated(async (voipToken) => {
                        const t = await getT();
                        if (!t) return;
                        fetch(`${getB()}/api/push/register-voip-token`, {
                          method: 'POST',
                          headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${t}` },
                          body: JSON.stringify({ voipToken }),
                        }).catch(() => {});
                      });

                      pushCallCleanup.current = PushKit.onIncomingCall((callData) => {
                        // Aviso de fin/respuesta: este dispositivo no debe abrir una
                        // llamada nueva, solo callar el timbre que tenga puesto.
                        const notifType2 = (callData as any).notificationType;
                        if (notifType2 === 'call_answered' || notifType2 === 'call_ended') {
                          const endedCallId = callData.callId;
                          if (!endedCallId) return;
                          if (notifType2 === 'call_answered') callManager.onCallAnsweredSSE(endedCallId);
                          else callManager.onCallEndedSSE(endedCallId);
                          return;
                        }
                        // Punto de entrada único — sin router.push
                        const rawOffer2 = (callData as any).offer;
                        let parsedOffer2 = rawOffer2;
                        if (typeof rawOffer2 === 'string') {
                          try { parsedOffer2 = JSON.parse(rawOffer2); } catch { parsedOffer2 = undefined; }
                        }
                        handleIncomingCall({
                          callId:       callData.callId,
                          callerName:   callData.callerName,
                          callerAvatar: (callData as any).callerAvatar || '',
                          callType:     callData.callType || 'audio',
                          offer:        parsedOffer2,
                        });
                      });
                    }
                  } catch (e) {
                    console.warn('[PushKit init skipped]', e);
                  }
                }

                notifCleanup.current = setupNotificationListeners(
                  (chatIdOrDeepLink, djangueData, messageId) => {
                    const destination = djangueData && getDjangueNotificationRoute(djangueData);
                    if (destination) {
                      router.push(destination as any);
                    } else if (chatIdOrDeepLink.startsWith('__djangue__')) {
                      const groupId = chatIdOrDeepLink.replace('__djangue__', '');
                      router.push({ pathname: '/djangue-detail', params: { id: groupId } } as any);
                    } else if (chatIdOrDeepLink) {
                      void openChatFromNotification(chatIdOrDeepLink, messageId);
                    }
                  },
                  (callData) => {
                    // Punto de entrada único: CallManager + overlay
                    // NO hacer router.push aquí — el overlay navega cuando el usuario acepta
                    handleIncomingCall({
                      callId:       callData.callId,
                      callerName:   callData.callerName,
                      callerAvatar: callData.callerAvatar || '',
                      callType:     (callData.callType || 'audio') as 'audio' | 'video',
                      offer:        callData.offer,
                    });
                  },
                );

                clearBadge();

                // Usar la respuesta capturada al inicio de init() — si el usuario
                // tapó una notificación que lanzó la app, esta ya tiene los datos.
                const lastResp = pendingLastResp
                  ?? await Notifications.getLastNotificationResponseAsync().catch(() => null);
                if (lastResp) {
                  const data = lastResp.notification.request.content.data as any;
                  // Esperar a que el router esté completamente montado
                  let quickActionApplied = false;
                  const navigateFromNotif = async () => {
                    if (quickActionApplied) return;
                    // Acción rápida (Responder / Marcar leído / Rechazar) con la
                    // app cerrada: se aplica una sola vez y no navega al chat.
                    if (await applyNotificationAction(
                      lastResp.actionIdentifier,
                      data,
                      (lastResp as any).userText,
                    )) {
                      quickActionApplied = true;
                      return;
                    }
                    if (data?.notificationType === 'incoming_call' && data?.callId) {
                      handleIncomingCall({
                        callId:       data.callId,
                        callerName:   data.callerName || tr('setUser'),
                        callerAvatar: data.callerAvatar || '',
                        callType:     data.callType || 'audio',
                        offer:        data.offer,
                      });
                    } else if (data?.chatId) {
                      await openChatFromNotification(data.chatId);
                    } else if (data?.type === 'djangue_notification' && data?.groupId) {
                      const destination = getDjangueNotificationRoute(data);
                      router.push((destination || { pathname: '/djangue-detail', params: { id: data.groupId } }) as any);
                    } else if (data?.type === 'reaction' && data?.chatId) {
                      await openChatFromNotification(data.chatId);
                    } else if (data?.notificationType === 'live_new' && data?.liveId) {
                      // Push de directo — añadir a notificaciones y navegar a stories
                      addNotification({
                        type: 'live',
                        title: data.title || `🔴 ${data.senderName || 'Un contacto'} está en directo`,
                        body: data.body || 'Toca para unirte',
                        liveId: data.liveId,
                        targetUserId: data.userId || data.hostId,
                      });
                    }
                  };
                  // Intentar varias veces para asegurar que el router esté listo
                  setTimeout(navigateFromNotif, 800);
                  setTimeout(navigateFromNotif, 1500);
                }
              } catch (e) {
                console.warn('[Notifications init error]', e);
              }
            // CRÍTICO: 2s en Android (antes 25s) — sin esto las llamadas entrantes
            // en los primeros 25s de la app se pierden silenciosamente.
            }, Platform.OS === 'android' ? 2000 : 300);

            const stopPresenceTracking = presenceCleanup.current;
            presenceCleanup.current = () => {
              stopPresenceTracking?.();
              clearInterval(hbTimer);
              clearInterval(sessTimer);
              clearInterval(weatherRefreshInterval);
              clearTimeout(locationTimer);
              clearTimeout(realtimeStartTimer);
              clearTimeout(presenceStartTimer);
              clearTimeout(registerSessionTimer);
              clearTimeout(callListenerTimer);
            };
            return;
          }

          const stopPresenceTracking = presenceCleanup.current;
          presenceCleanup.current = () => {
            stopPresenceTracking?.();
            clearInterval(hbTimer);
            clearInterval(sessTimer);
            clearInterval(weatherRefreshInterval);
            clearTimeout(locationTimer);
            clearTimeout(realtimeStartTimer);
            clearTimeout(presenceStartTimer);
            clearTimeout(registerSessionTimer);
          };

        } catch (e) {
          // Error de red/servidor — no crashear, el usuario ya está en los tabs
          console.warn('[Background init error]', e);
          if (mounted) setChecking(false);
        }

      } catch {
        if (mounted) {
          await clearToken().catch(() => {});
          setChecking(false);
          if (!isAuthPath(pathname)) {
            router.replace('/welcome');
          }
        }
      }
    };

    init();

    Linking.getInitialURL().then(handleDeepLink);
    const linkSub = Linking.addEventListener('url', ({ url }) => handleDeepLink(url));

    return () => {
      mounted = false;
      clearTimeout(safetyTimer);
      linkSub.remove();
      notifCleanup.current?.();
      pushTokenCleanup.current?.();
      pushCallCleanup.current?.();
      presenceCleanup.current?.();
    };
  }, []);

  // ── Cuando welcome termina y navega al login, verificar auth ────
  // El init() ya terminó con return en pathname='/', este efecto
  // se dispara cuando el pathname cambia a una ruta de auth.
  // EXCEPCIÓN: si el path incluye el parámetro mode=add_account,
  // el usuario está añadiendo una cuenta nueva y NO debemos redirigir.
  useEffect(() => {
    if (!isAuthPath(pathname)) return;
    // Si el usuario ya tiene sesión válida, mandarlo a tabs
    // pero SOLO si llegamos aquí desde el flujo normal (welcome → login),
    // no cuando el usuario navega intencionalmente para añadir cuenta.
    // El flag addingAccount se establece en AccountSwitcher.
    (async () => {
      try {
        // Verificar si es una navegación intencional (añadir cuenta)
        const AsyncStorage = (await import('@react-native-async-storage/async-storage')).default;
        const addingAccount = await AsyncStorage.getItem('egchat_adding_account').catch(() => null);
        if (addingAccount === '1') return; // No redirigir — usuario añadiendo cuenta

        const isAuth = await authAPI.isAuthenticated();
        if (isAuth) {
          const me = await authAPI.me().catch(() => null);
          if (me?.id) router.replace('/(tabs)');
        }
      } catch {}
    })();
  }, [pathname]);

  const isQrRoute = pathname === '/_qr-scanner' || pathname === '/_qr-login';

  return (
    <RootErrorBoundary>
      <GestureHandlerRootView style={{ flex: 1 }}>
        <SafeAreaProvider>
          <LanguageProvider>
          <FontProvider>
          <ActiveCallProvider>
          <ThemeProvider>
            <PaymentPinProvider>
            <LocalizedAppContent>
            <StatusBarController />
            <Stack screenOptions={{ headerShown: false }}>
              <Stack.Screen name="index" />
              <Stack.Screen name="(auth)" />
              <Stack.Screen name="(tabs)" />
              <Stack.Screen name="(web)" options={{ headerShown: false }} />
              <Stack.Screen name="chat/[id]" />
              <Stack.Screen name="contacts" options={{ presentation: 'fullScreenModal' }} />
              <Stack.Screen name="stories" options={{ presentation: 'fullScreenModal' }} />
              <Stack.Screen name="map" options={{ presentation: 'fullScreenModal' }} />
              <Stack.Screen name="_qr-scanner" options={{ presentation: 'fullScreenModal' }} />
              <Stack.Screen name="call/[callId]" options={{
                presentation: 'card',
                animation: 'slide_from_bottom',
                gestureEnabled: false,
                headerShown: false,
              }} />
              <Stack.Screen name="bancos" options={{ presentation: 'fullScreenModal' }} />
              <Stack.Screen name="cemac" options={{ presentation: 'fullScreenModal' }} />
              <Stack.Screen name="ocio" options={{ presentation: 'fullScreenModal' }} />
              <Stack.Screen name="supermercados" options={{ presentation: 'fullScreenModal' }} />
              <Stack.Screen name="apuestas" options={{ presentation: 'fullScreenModal' }} />
              <Stack.Screen name="servicios-diarios" options={{ presentation: 'fullScreenModal' }} />
              <Stack.Screen name="seguros-salud" options={{ presentation: 'fullScreenModal' }} />
              <Stack.Screen name="mitaxi" options={{ presentation: 'fullScreenModal' }} />
              <Stack.Screen name="taxi-driver" options={{ presentation: 'fullScreenModal' }} />
              <Stack.Screen name="new-chat" options={{ presentation: 'fullScreenModal' }} />
              <Stack.Screen name="welcome" options={{ animation: 'fade' }} />
              <Stack.Screen name="ajustes" />
              <Stack.Screen name="historial-completo" options={{ presentation: 'fullScreenModal' }} />
              <Stack.Screen name="moments" options={{ presentation: 'fullScreenModal' }} />
              <Stack.Screen name="broadcast" options={{ presentation: 'fullScreenModal' }} />
              <Stack.Screen name="channels" options={{ presentation: 'fullScreenModal' }} />
              <Stack.Screen name="global-search" options={{ presentation: 'fullScreenModal' }} />
              <Stack.Screen name="business-profile" options={{ presentation: 'fullScreenModal' }} />
              <Stack.Screen name="call-history" options={{ presentation: 'fullScreenModal' }} />
              <Stack.Screen name="group-call" options={{ presentation: 'fullScreenModal', gestureEnabled: false }} />
              <Stack.Screen name="mini-apps" options={{ presentation: 'fullScreenModal' }} />
              <Stack.Screen name="mini-app-player" options={{ presentation: 'fullScreenModal' }} />
              <Stack.Screen name="barcos" options={{ presentation: 'fullScreenModal' }} />
              <Stack.Screen name="djangue" options={{ presentation: 'fullScreenModal' }} />
              <Stack.Screen name="djangue-detail" options={{ presentation: 'fullScreenModal' }} />
              <Stack.Screen name="djangue-create" options={{ presentation: 'fullScreenModal' }} />
              <Stack.Screen name="djangue-pay" options={{ presentation: 'fullScreenModal' }} />
              <Stack.Screen name="djangue-add-member" options={{ presentation: 'fullScreenModal' }} />
              <Stack.Screen name="_qr-login" options={{ presentation: 'fullScreenModal' }} />
            </Stack>
            {checking && !isWelcomePath(pathname) && !isCallPath(pathname) && (
              <View style={st.overlay}>
                <ActivityIndicator size="large" color={Colors.accent} />
              </View>
            )}
            <ToastContainer />
            <LegalConsentGate enabled={!checking} />
            <OfflineBanner />
            {!isQrRoute && <UpdateBanner />}
            <FloatingCallBar />
<<<<<<< HEAD
            <FloatingLiaButton />
            <FloatingHomeButton />
=======
            <LiveNotificationBanner />
            {!isQrRoute && <FloatingLiaButton />}
            {!isQrRoute && <FloatingHomeButton />}
>>>>>>> origin/main
            {/* ── Overlay llamada entrante (app abierta) ── */}
            {incomingCall && (
              <IncomingCallOverlay
                callData={incomingCall}
                onAccept={() => {
                  const c = incomingCall;
                  setIncomingCall(null);
                  // El usuario ya pulsó "Aceptar" en este overlay: la pantalla
                  // de llamada debe contestar sola. Sin autoAccept se mostraba
                  // otra vez el botón de aceptar y el caller seguía timbrando
                  // mientras el callee creía haber contestado.
                  router.push({ pathname: '/call/[callId]', params: {
                    callId:      c.callId,
                    targetName:  c.callerName,
                    targetAvatar: c.callerAvatar || '',
                    callType:    c.callType || 'audio',
                    role:        'callee',
                    offer:       c.offer ? JSON.stringify(c.offer) : undefined,
                    autoAccept:  '1',
                  }} as any);
                }}
                onReject={() => {
                  setIncomingCall(null);
                  // Rechazar en el manager para que limpie estado y envíe end al servidor
                  callManager.rejectCall().catch(() => {});
                }}
              />
            )}
            {MONEY_OPERATIONS_ENABLED && (
            <IncomingTransferModal
              transfer={incomingTransfer}
              onAccepted={(newBalance) => {
                // Notificar al chat para que actualice el texto del mensaje pendiente
                if (incomingTransfer?.transferId) {
                  emitTransferResolved(incomingTransfer.transferId, 'accepted');
                }
                setGlobalWalletBalance(newBalance);
                setIncomingTransfer(null);
                addNotification({
                  type: 'message',
                  title: '💸 Dinero recibido',
                  body: `${(incomingTransfer?.amount ?? 0).toLocaleString()} XAF añadidos a tu monedero`,
                  chatId: undefined,
                });
              }}
              onCancelled={() => {
                // Notificar al chat para que actualice el texto del mensaje pendiente
                if (incomingTransfer?.transferId) {
                  emitTransferResolved(incomingTransfer.transferId, 'cancelled');
                }
                setIncomingTransfer(null);
              }}
              onDismiss={() => setIncomingTransfer(null)}
            />
            )}
            <AccountSuspendedModal
              visible={suspensionData !== null}
              reason={suspensionData?.reason}
              requirements={suspensionData?.requirements || []}
              onLogout={async () => {
                setSuspensionData(null);
                await clearToken();
                router.replace('/welcome');
              }}
            />
            </LocalizedAppContent>
            </PaymentPinProvider>
          </ThemeProvider>
          </ActiveCallProvider>
          </FontProvider>
          </LanguageProvider>
        </SafeAreaProvider>
      </GestureHandlerRootView>
    </RootErrorBoundary>
  );
}

const st = StyleSheet.create({
  overlay: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: Colors.bgPrimary,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
