/**
 * notifications.ts — Notificaciones nativas con expo-notifications
 * Funciona con el teléfono hibernado gracias a FCM (Android) y APNs (iOS)
 * Push y VoIP activos — Apple Developer Program configurado
 */
import * as Notifications from 'expo-notifications';
import * as TaskManager from 'expo-task-manager';
import Constants from 'expo-constants';
import { Platform, NativeModules, NativeEventEmitter } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { chatAPI, getToken } from './api';
import { MONEY_OPERATIONS_ENABLED, guardMoneyOperation } from './config/walletConfig';
import { RichNotifications } from './native/RichNotifications';
import { playNotification } from './hooks/useSounds';
import { t as tr } from './translations';

const API_BASE = process.env.EXPO_PUBLIC_API_URL || 'https://egchat-api-xlxj.onrender.com';
const BACKGROUND_TASK = 'EGCHAT_BACKGROUND_NOTIFICATION';
const PUSH_ENABLED = true; // activar push nativo

// ── Configurar cómo se muestran las notificaciones en primer plano ──────────
Notifications.setNotificationHandler({
  handleNotification: async (notification) => {
    const data = notification.request.content.data as any;
    const isCall = data?.notificationType === 'incoming_call';
    // Android: si el módulo rico está en el build, él pinta la notificación
    // (con avatar y acciones). Mostrar además la de expo duplicaría el aviso.
    const androidRich = Platform.OS === 'android' && !!NativeModules.EGChatRichNotification;
    return {
      shouldShowAlert: true,
      // Llamadas: en iOS el CallKit las gestiona con su UI nativa.
      // En Android NO hay CallKit → mostramos el banner para que el usuario
      // vea la llamada aunque la app esté en primer plano.
      shouldShowBanner: Platform.OS === 'ios' ? !isCall : (isCall ? true : !androidRich),
      shouldShowList: Platform.OS === 'ios' ? true : (isCall ? true : !androidRich),
      // Para mensajes en primer plano: NO reproducir sonido del sistema
      // porque RichNotifications.show() ya da el feedback visual/auditivo
      // Para llamadas: tampoco — el ringtone lo maneja startRingtone()
      shouldPlaySound: !isCall,
      shouldSetBadge: !isCall,
      priority: isCall
        ? Notifications.AndroidNotificationPriority.MAX
        : Notifications.AndroidNotificationPriority.HIGH,
    };
  },
});

// ── Tarea en segundo plano para notificaciones recibidas con app cerrada ────
// Android: FCM despierta la app con alta prioridad, esta tarea procesa la
// notificación de llamada entrante y guarda los datos en AsyncStorage para
// que _layout.tsx los recoja cuando la app se abra.
TaskManager.defineTask(BACKGROUND_TASK, async ({ data, error }: any) => {
  if (error) {
    console.warn('[BGTask] Error:', error);
    return;
  }
  try {
    const notification = data?.notification;
    const payload = notification?.request?.content?.data as any;
    if (!payload) return;

    if (payload?.notificationType === 'incoming_call') {
      // Guardar en AsyncStorage para que _layout.tsx lo consuma al montar
      await AsyncStorage.setItem('egchat_pending_call', JSON.stringify({
        callId: payload.callId,
        callerName: payload.callerName,
        callerAvatar: payload.callerAvatar || '',
        callType: payload.callType || 'audio',
        offer: payload.offer || null,
        timestamp: Date.now(),
      }));
    }
  } catch (e) {
    console.warn('[BGTask] Error procesando notificación:', e);
  }
});

// ── Crear canales Android ───────────────────────────────────────────────────
// Se llama al inicio de la app para asegurar que los canales existen.
// No borra ni recrea — eso lo hace refreshAndroidChannels cuando el usuario
// cambia el tono desde ajustes.
async function createChannels() {
  if (Platform.OS !== 'android') return;

  const { getSoundSettings } = await import('./hooks/useSounds');
  const soundSettings = await getSoundSettings();

  // Tono de mensajes: usa messageTone del usuario (fallback: egchat.wav)
  const messageSoundFile =
    soundSettings.messageTone === 'none'
      ? undefined
      : `${soundSettings.messageTone}.wav`;

  // Tono de llamadas: usa ringtone del usuario (fallback: classic.wav)
  const callSoundFile =
    soundSettings.ringtone === 'none' || soundSettings.ringtone === 'vibrate_only'
      ? undefined
      : `${soundSettings.ringtone}.wav`;

  // Solo crear si no existen (no borramos para evitar gap de notificaciones al inicio)
  const existing = await Notifications.getNotificationChannelsAsync().catch(() => []);
  const existingIds = new Set(existing.map((c) => c.id));

  if (!existingIds.has('egchat-messages')) {
    await Notifications.setNotificationChannelAsync('egchat-messages', {
      name: 'Mensajes',
      importance: Notifications.AndroidImportance.HIGH,
      vibrationPattern: soundSettings.vibrationEnabled ? [0, 250, 250, 250] : undefined,
      sound: messageSoundFile,
      enableVibrate: soundSettings.vibrationEnabled,
      showBadge: true,
    });
  }

  if (!existingIds.has('egchat-calls-v2')) {
    await Notifications.setNotificationChannelAsync('egchat-calls-v2', {
      name: 'Llamadas',
      importance: Notifications.AndroidImportance.MAX,
      vibrationPattern: soundSettings.vibrationEnabled ? [0, 500, 200, 500, 200, 500] : undefined,
      sound: callSoundFile,
      enableVibrate: soundSettings.vibrationEnabled,
      showBadge: false,
      bypassDnd: true,
      lockscreenVisibility: Notifications.AndroidNotificationVisibility.PUBLIC,
    });
  }
}

// ── Recrear canales Android cuando el usuario cambia el tono ──────────────
// Llamar desde sonidos.tsx después de guardar un nuevo tono.
export async function refreshAndroidChannels(): Promise<void> {
  if (Platform.OS !== 'android') return;

  const { getSoundSettings } = await import('./hooks/useSounds');
  const soundSettings = await getSoundSettings();

  const messageSoundFile =
    soundSettings.messageTone === 'none'
      ? undefined
      : `${soundSettings.messageTone}.wav`;

  const callSoundFile =
    soundSettings.ringtone === 'none' || soundSettings.ringtone === 'vibrate_only'
      ? undefined
      : `${soundSettings.ringtone}.wav`;

  // Borrar y recrear para que el nuevo sonido aplique
  await Notifications.deleteNotificationChannelAsync('egchat-messages').catch(() => {});
  await Notifications.deleteNotificationChannelAsync('egchat-calls-v2').catch(() => {});

  await Notifications.setNotificationChannelAsync('egchat-messages', {
    name: 'Mensajes',
    importance: Notifications.AndroidImportance.HIGH,
    vibrationPattern: soundSettings.vibrationEnabled ? [0, 250, 250, 250] : undefined,
    sound: messageSoundFile,
    enableVibrate: soundSettings.vibrationEnabled,
    showBadge: true,
  });

  await Notifications.setNotificationChannelAsync('egchat-calls-v2', {
    name: 'Llamadas',
    importance: Notifications.AndroidImportance.MAX,
    vibrationPattern: soundSettings.vibrationEnabled ? [0, 500, 200, 500, 200, 500] : undefined,
    sound: callSoundFile,
    enableVibrate: soundSettings.vibrationEnabled,
    showBadge: false,
    bypassDnd: true,
    lockscreenVisibility: Notifications.AndroidNotificationVisibility.PUBLIC,
  });
}

// ── Categorías iOS ──────────────────────────────────────────────────────────
// El backend pide la categoría EGCHAT_CALL en el push de llamadas. Sin ella, el
// banner de una llamada entrante no tiene botones y con el teléfono bloqueado el
// usuario no puede ni rechazar. Hay que registrarla antes de que llegue el push.
export async function ensureIosCategories() {
  if (Platform.OS !== 'ios') return;
  try {
    await Notifications.setNotificationCategoryAsync('EGCHAT_CALL', [
      {
        identifier: 'EGCHAT_ANSWER',
        buttonTitle: 'Aceptar',
        // authentication-required: no se contesta sola dentro de un bolsillo.
        // opensAppToForeground: con la app cerrada el listener solo dispara si
        // la llamada abre la app.
        options: { isAuthenticationRequired: true, opensAppToForeground: true },
      },
      {
        identifier: 'EGCHAT_REJECT',
        buttonTitle: 'Rechazar',
        options: { isDestructive: true, opensAppToForeground: false },
      },
    ]);
    // Mensajes: las mismas acciones que la notificación rica de Android
    // (Responder / Marcar leído). El servidor ya pide esta categoría en el aps.
    await Notifications.setNotificationCategoryAsync('EGCHAT_MESSAGE', [
      {
        identifier: 'REPLY_ACTION',
        buttonTitle: 'Responder',
        textInput: { submitButtonTitle: 'Enviar', placeholder: 'Responder…' },
        options: { opensAppToForeground: false },
      },
      {
        identifier: 'MARK_READ_ACTION',
        buttonTitle: 'Marcar leído',
        options: { opensAppToForeground: false },
      },
    ]);
  } catch { /* el NSE puede haber fijado otra categoría; no es crítico */ }
}

// ── Solicitar permisos y registrar token FCM ────────────────────────────────
let pushTokenListenerRegistered = false;

export async function registerForPushNotifications(): Promise<string | null> {
  if (Platform.OS === 'web') return null;
  if (!PUSH_ENABLED) return null;

  await createChannels();
  await ensureIosCategories();
  const { installIosPushSound } = await import('./hooks/useSounds');
  await installIosPushSound();

  // Expo puede rotar el token (reinstalo, cambio de cuenta APNs, OTA). Sin
  // este listener el servidor se queda con el token viejo y el push se
  // descarta hasta el próximo arranque.
  if (!pushTokenListenerRegistered) {
    pushTokenListenerRegistered = true;
    try {
      Notifications.addPushTokenListener((tokenInfo) => {
        const token = tokenInfo?.data;
        if (!token) return;
        void AsyncStorage.setItem('expoPushToken', token)
          .then(() => syncTokenWithServer(token));
      });
    } catch (e: any) {
      pushTokenListenerRegistered = false;
      console.warn('[Push] No se pudo registrar el listener de token:', e?.message || e);
    }
  }

  // Registrar background task para recibir llamadas con app suspendida (Android)
  if (Platform.OS === 'android') {
    try {
      const isRegistered = await TaskManager.getRegisteredTasksAsync()
        .then((tasks: TaskManager.RegisteredTask[]) => tasks.some((t: TaskManager.RegisteredTask) => t.taskName === BACKGROUND_TASK))
        .catch(() => false);
      if (!isRegistered) {
        await Notifications.registerTaskAsync(BACKGROUND_TASK).catch(() => {});
      }
    } catch { /* silencioso */ }
  }

  const { status: existing } = await Notifications.getPermissionsAsync();
  let finalStatus = existing;

  if (existing !== 'granted') {
    const { status } = await Notifications.requestPermissionsAsync({
      ios: {
        allowAlert: true,
        allowBadge: true,
        allowSound: true,
        allowCriticalAlerts: true,
      },
    });
    finalStatus = status;
  }

  if (finalStatus !== 'granted') {
    // Notification permissions denied
    return null;
  }

  // Obtener token Expo Push (que internamente usa FCM en Android)
  // projectId debe ser el EAS Project ID (UUID de expo.dev/accounts/<user>/projects/<slug>)
  // Si no tienes EAS configurado, corre: npx eas init
  let expoPushToken: string | null = null;
  let nativeDeviceToken: string | null = null;
  const projectId = Constants.expoConfig?.extra?.eas?.projectId
    ?? Constants.easConfig?.projectId
    ?? undefined;
  console.log(`[Push] Iniciando registro. Platform: ${Platform.OS}, projectId: ${projectId}`);
  try {
    const tokenData = await Notifications.getExpoPushTokenAsync({ projectId });
    expoPushToken = tokenData.data;
    console.log(`[Push] ExponentPushToken obtenido: ...${expoPushToken.slice(-12)}`);
  } catch (e: any) {
    console.warn('[Push] getExpoPushTokenAsync falló:', e?.message || e);
    // Fallback al token nativo APNs/FCM
    try {
      const nativeToken = await Notifications.getDevicePushTokenAsync();
      expoPushToken = nativeToken.data as string;
      console.log(`[Push] Token nativo (${Platform.OS}) obtenido: ...${String(expoPushToken).slice(-12)}`);
    } catch (e2: any) {
      console.warn('[Push] getDevicePushTokenAsync también falló:', e2?.message || e2);
    }
  }

  // iOS: registrar AMBOS tokens — ExponentPushToken para compatibilidad general
  // y el token APNs nativo para envíos directos con mutable-content (fotos en notificaciones)
  if (Platform.OS === 'ios' && expoPushToken) {
    try {
      const nativeToken = await Notifications.getDevicePushTokenAsync();
      nativeDeviceToken = nativeToken.data as string;
      console.log(`[Push] Token APNs nativo: ...${String(nativeDeviceToken).slice(-12)}`);
    } catch (error: any) {
      console.warn('[Push] No se pudo obtener token APNs directo:', error?.message || error);
    }
  }

  // Android registra además el token FCM directo. Las llamadas urgentes se
  // entregan como data-only para que el receptor nativo funcione con la app
  // cerrada, sin depender de que el proceso JavaScript se inicie a tiempo.
  let fcmToken: string | null = null;
  if (Platform.OS === 'android') {
    try {
      const { NativeCallKit } = await import('./native/CallKit');
      fcmToken = await NativeCallKit.getFcmToken();
    } catch (error) {
      console.warn('[Push] No se pudo obtener token FCM directo:', error);
    }
  }

  if (!expoPushToken && !fcmToken && !nativeDeviceToken) {
    console.warn('[Push] ❌ Sin ningún token push — las notificaciones no funcionarán en background');
    return null;
  }

  console.log(`[Push] Tokens obtenidos — expo: ${!!expoPushToken}, fcm: ${!!fcmToken}, apns: ${!!nativeDeviceToken}`);

  if (expoPushToken) {
    await AsyncStorage.setItem('expoPushToken', expoPushToken);
    await syncTokenWithServer(expoPushToken);
  }

  if (fcmToken && fcmToken !== expoPushToken) {
    await syncTokenWithServer(fcmToken);
  }

  if (nativeDeviceToken && nativeDeviceToken !== expoPushToken) {
    await syncTokenWithServer(nativeDeviceToken);
  }

  // Tokens que quedaron en cola en sesiones anteriores sin JWT
  await retryPendingPushTokenSync().catch(() => {});

  return expoPushToken || fcmToken || nativeDeviceToken;
}

// ── Enviar token al servidor ────────────────────────────────────────────────
// El alta viaja con el JWT del usuario: si todavía no hay sesión, o si la
// llamada falla, el token se encola y se reintenta al iniciar sesión.
const PENDING_PUSH_TOKENS_KEY = 'egchat_pending_push_tokens';

async function queuePushToken(token: string) {
  try {
    const raw = await AsyncStorage.getItem(PENDING_PUSH_TOKENS_KEY);
    const list: string[] = raw ? JSON.parse(raw) : [];
    if (!list.includes(token)) {
      list.push(token);
      await AsyncStorage.setItem(PENDING_PUSH_TOKENS_KEY, JSON.stringify(list.slice(-5)));
    }
  } catch { /* cola no crítica */ }
}

async function dequeuePushToken(token: string) {
  try {
    const raw = await AsyncStorage.getItem(PENDING_PUSH_TOKENS_KEY);
    if (!raw) return;
    const list: string[] = JSON.parse(raw);
    const next = list.filter(t => t !== token);
    if (next.length !== list.length) {
      await AsyncStorage.setItem(PENDING_PUSH_TOKENS_KEY, JSON.stringify(next));
    }
  } catch { /* ignorar */ }
}

export async function syncTokenWithServer(expoPushToken: string): Promise<boolean> {
  const authToken = await getToken();
  if (!authToken) {
    await queuePushToken(expoPushToken);
    console.warn('[Push] syncTokenWithServer: sin authToken, token en cola para reintentar');
    return false;
  }

  const isExpoToken  = expoPushToken.startsWith('ExponentPushToken');
  const tokenType    = isExpoToken ? 'expo' : (Platform.OS === 'ios' ? 'apns' : 'fcm');

  console.log(`[Push] Enviando token al servidor (${tokenType}/${Platform.OS}): ...${expoPushToken.slice(-8)}`);
  try {
    const res = await fetch(`${API_BASE}/api/push/register-expo-token`, {
      method: 'POST',
      headers: {
        'Content-Type':  'application/json',
        Authorization:   `Bearer ${authToken}`,
      },
      body: JSON.stringify({
        expoPushToken,
        platform:  Platform.OS,
        tokenType,
      }),
    });
    if (!res.ok) {
      const err = await res.json().catch(() => ({ message: res.statusText }));
      throw new Error(err.message || `HTTP ${res.status}`);
    }
    await dequeuePushToken(expoPushToken);
    console.log(`[Push] ✅ Token registrado en servidor correctamente`);
    return true;
  } catch (e: any) {
    await queuePushToken(expoPushToken);
    console.warn('[Push] ❌ No se pudo registrar token push:', e?.message || e);
    return false;
  }
}

/** Reintenta los tokens que no pudieron registrarse por falta de sesión. */
export async function retryPendingPushTokenSync(): Promise<void> {
  if (!(await getToken())) return;
  let list: string[] = [];
  try {
    const raw = await AsyncStorage.getItem(PENDING_PUSH_TOKENS_KEY);
    list = raw ? JSON.parse(raw) : [];
  } catch { return; }
  if (!Array.isArray(list) || list.length === 0) return;
  console.log(`[Push] Reintentando ${list.length} token(s) en cola`);
  await Promise.allSettled(list.map(token => syncTokenWithServer(token)));
}

// ── Registrar token VoIP iOS (PushKit) ─────────────────────────────────────
export async function syncVoIPTokenWithServer(voipToken: string) {
  if (Platform.OS !== 'ios') return;
  if (voipToken) {
    try { await AsyncStorage.setItem('voipToken', voipToken); } catch {}
  }
  const authToken = await getToken();
  if (!authToken) return;

  try {
    const res = await fetch(`${API_BASE}/api/push/register-voip-token`, {
      method: 'POST',
      headers: {
        'Content-Type':  'application/json',
        Authorization:   `Bearer ${authToken}`,
      },
      body: JSON.stringify({ voipToken }),
    });
    if (!res.ok) {
      const err = await res.json().catch(() => ({ message: res.statusText }));
      throw new Error(err.message || `HTTP ${res.status}`);
    }
    console.log('✅ Token VoIP registrado en servidor');
  } catch (e) {
    console.warn('No se pudo registrar token VoIP:', e);
  }
}

// ── Escuchar notificaciones recibidas (app en primer plano) ─────────────────
export function getDjangueNotificationRoute(data: Record<string, unknown>) {
  if (data?.type !== 'djangue_notification' || typeof data.groupId !== 'string') return null;
  const pathname = data.subtype === 'cycle_completed' ? '/djangue-cycle-decision'
    : data.subtype === 'invitation' ? '/djangue-accept' : '/djangue-detail';
  const params: Record<string, string> = { id: data.groupId };
  if (typeof data.invitationId === 'string') params.invitationId = data.invitationId;
  return { pathname, params };
}

export function setupNotificationListeners(
  onMessage: (chatId: string, djangueData?: Record<string, unknown>, messageId?: string) => void,
  onCall: (callData: { callId: string; callerName: string; callerAvatar?: string; callType: string; offer?: object }) => void
) {
  // Acciones pulsadas desde una notificación Android mientras la app dormía.
  setupAndroidActionListener();
  consumeAndroidNotificationActions().catch(() => {});

  // Guard anti-duplicado: evita navegar dos veces al mismo callId.
  // Situación problemática: receivedSub dispara onCall cuando llega la push con
  // app abierta, y luego responseSub la vuelve a disparar cuando el usuario toca
  // la notificación. El guard lo bloquea durante 8s (tiempo más que suficiente).
  let lastHandledCallId: string | null = null;
  let lastHandledCallTs = 0;
  const CALL_DEDUP_MS = 8000;

  const handleIncomingCall = (data: any) => {
    const callId = data?.callId;
    if (!callId) return;
    const now = Date.now();
    if (callId === lastHandledCallId && now - lastHandledCallTs < CALL_DEDUP_MS) return;
    lastHandledCallId = callId;
    lastHandledCallTs = now;
    onCall({
      callId,
      callerName: data.callerName,
      callerAvatar: data.callerAvatar || '',
      callType: data.callType || 'audio',
      offer: data.offer,
    });
  };

  // Notificación recibida con app abierta
  const receivedSub = Notifications.addNotificationReceivedListener((notification) => {
    const data = notification.request.content.data as any;
    if (data?.notificationType === 'incoming_call') {
      handleIncomingCall(data);
    } else if (data?.notificationType === 'live_new' && data?.liveId) {
      // Importar addNotification dinámicamente para evitar dependencia circular
      import('./store/appStore').then(({ addNotification }) => {
        addNotification({
          type: 'live',
          title: data.title || `🔴 ${data.senderName || 'Un contacto'} está en directo`,
          body: data.body || 'Toca para unirte',
          liveId: data.liveId,
          targetUserId: data.userId || data.hostId,
        });
      }).catch(() => {});
    } else if (data?.chatId) {
      // NO llamar playNotification() aquí — el canal de notificaciones
      // (egchat-messages en Android, APNs en iOS) ya reproduce el tono.
      // Llamarlo manualmente causaría doble sonido.
      if (Platform.OS === 'android') {
        // Mostrar notificación rica nativa cuando la app está en primer plano
        RichNotifications.show({
          chatId: data.chatId,
          senderName: data.senderName || notification.request.content.title || 'EGChat',
          senderAvatar: data.senderAvatar || '',
          messageText: notification.request.content.body || '',
          messageType: data.messageType || 'text',
          imageUrl: data.imageUrl || '',
        });
      }
      // iOS en primer plano: el handler ya tiene shouldPlaySound:true,
      // no necesitamos nada adicional aquí.
    }
  });

  // Usuario tocó la notificación o usó acción rápida. messageId viaja hasta
  // el router para mostrar exactamente el mensaje de la notificación.
  const handleNotificationResponse = async (response: Notifications.NotificationResponse) => {
    const data = response.notification.request.content.data as any;
    if (await applyNotificationAction(response.actionIdentifier, data, (response as any).userText)) return;

    if (data?.notificationType === 'incoming_call') {
      handleIncomingCall(data);
    } else if (data?.notificationType === 'live_new' && data?.liveId) {
      import('./store/appStore').then(({ addNotification }) => {
        addNotification({
          type: 'live',
          title: data.title || `🔴 ${data.senderName || 'Un contacto'} está en directo`,
          body: data.body || 'Toca para unirte',
          liveId: data.liveId,
          targetUserId: data.userId || data.hostId,
        });
      }).catch(() => {});
    } else if (getDjangueNotificationRoute(data)) {
      onMessage('', data);
    } else if (data?.chatId) {
      onMessage(data.chatId, undefined, data.messageId || data.message_id || data.id);
    }
  };
  const responseSub = Notifications.addNotificationResponseReceivedListener(handleNotificationResponse);

  // Si la aplicación estaba completamente cerrada, Expo conserva la última
  // respuesta hasta que JavaScript está listo. Consumirla aquí evita que el
  // toque se pierda antes de que se registre el listener.
  Notifications.getLastNotificationResponseAsync().then(async (response) => {
    if (!response) return;
    await handleNotificationResponse(response);
    await Notifications.clearLastNotificationResponseAsync().catch(() => {});
  }).catch(() => {});

  return () => {
    receivedSub.remove();
    responseSub.remove();
  };
}

// ── Limpiar badge ───────────────────────────────────────────────────────────
// ── Acciones de notificación Android (Responder / Marcar leído) ─────────────
// Nacen en un BroadcastReceiver nativo para funcionar con la app cerrada y se
// persisten hasta que hay sesión. Este consumidor las envía y las vacía.
let androidActionListenerReady = false;

async function guardDjangueNotificationAction(chatId: string): Promise<boolean> {
  if (MONEY_OPERATIONS_ENABLED) return true;
  try {
    if (await chatAPI.isDjangue(chatId)) return guardMoneyOperation();
  } catch {
    return guardMoneyOperation();
  }
  return true;
}

export async function consumeAndroidNotificationActions(): Promise<void> {
  if (Platform.OS !== 'android') return;
  // Sin sesión no se puede responder ni marcar leído: la acción sigue
  // guardada y se reintenta en el próximo arranque.
  if (!(await getToken())) return;
  const raw = await RichNotifications.getAndClearPendingActions();
  if (!raw || raw === '[]') return;

  let actions: Array<{ chatId?: string; action?: string; text?: string }> = [];
  try { actions = JSON.parse(raw); } catch { return; }

  for (const item of actions) {
    const chatId = item?.chatId;
    if (!chatId) continue;
    if (!(await guardDjangueNotificationAction(chatId))) continue;
    try {
      if (item.action === 'reply' && item.text?.trim()) {
        const { chatAPI } = await import('./api');
        await chatAPI.sendMessage(chatId, { text: item.text.trim() });
      } else if (item.action === 'read') {
        const token = await getToken();
        if (token) {
          await fetch(`${API_BASE}/api/chats/${chatId}/read-all`, {
            method: 'POST',
            headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
          }).catch(() => {});
        }
      }
    } catch (e) {
      console.warn('[Notif] No se pudo aplicar la acción de la notificación:', e);
    }
  }
  await clearBadge().catch(() => {});
}

function setupAndroidActionListener(): void {
  if (androidActionListenerReady || Platform.OS !== 'android') return;
  if (!NativeModules.EGChatRichNotification) return;
  androidActionListenerReady = true;
  try {
    new NativeEventEmitter(NativeModules.EGChatRichNotification)
      .addListener('EGChatNotificationAction', () => {
        consumeAndroidNotificationActions().catch(() => {});
      });
  } catch {
    androidActionListenerReady = false;
  }
}

/**
 * Aplica una acción rápida de notificación (Responder / Marcar leído /
 * Rechazar llamada) tanto en caliente como al arrancar con la app cerrada.
 * Devuelve true si la respuesta era una acción rápida y ya se aplicó; en ese
 * caso no se debe navegar al chat.
 */
export async function applyNotificationAction(
  action: string,
  data: any,
  userText?: string,
): Promise<boolean> {
  if (data?.notificationType === 'incoming_call' && action === 'EGCHAT_REJECT') {
    // Rechazar desde el banner: avisar al servidor para que el llamante deje
    // de timbrar. Con la app recién abierta puede no haber sesión → por API.
    const { callManager } = await import('./call/CallManager');
    if (callManager.session?.callId === data?.callId) {
      callManager.rejectCall().catch(() => {});
    } else if (data?.callId) {
      const { callAPI } = await import('./api');
      callAPI.reject(data.callId).catch(() => {});
    }
    return true;
  }

  if ((action === 'REPLY_ACTION' || action === 'MARK_READ_ACTION') && data?.chatId) {
    if (!(await guardDjangueNotificationAction(data.chatId))) return true;
  }

  if (action === 'REPLY_ACTION') {
    const text = userText?.trim();
    if (text && data?.chatId) {
      try {
        const { chatAPI } = await import('./api');
        await chatAPI.sendMessage(data.chatId, { text });
        await clearBadge();
      } catch (e) {
        console.warn('[Notif] Error en respuesta rápida:', e);
      }
    }
    return true;
  }

  if (action === 'MARK_READ_ACTION') {
    const chatId = data?.chatId;
    if (chatId) {
      try {
        const token = await getToken();
        if (token) {
          await fetch(`${API_BASE}/api/chats/${chatId}/read-all`, {
            method: 'POST',
            headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
          }).catch(() => {});
        }
        await clearBadge();
      } catch (e) {
        console.warn('[Notif] Error marcando como leído:', e);
      }
    }
    return true;
  }

  return false;
}

export async function clearBadge() {
  await Notifications.setBadgeCountAsync(0);
}

// ── 4a Notificación local de reacción ──────────────────────────────────────
/**
 * Dispara una notificación local cuando alguien reacciona a un mensaje propio.
 * Se llama desde el evento SSE/Supabase de reacciones.
 */
export async function notifyReaction(params: {
  senderName: string;
  emoji: string;
  messagePreview?: string;
  chatId: string;
  chatName: string;
}) {
  try {
    const { senderName, emoji, messagePreview, chatId, chatName } = params;
    const body = messagePreview
      ? `"${messagePreview.slice(0, 40)}${messagePreview.length > 40 ? '…' : ''}"`
      : tr('xtTuMensaje');

    await Notifications.scheduleNotificationAsync({
      content: {
        title: `${senderName} reaccionó ${emoji}`,
        body: `En ${chatName}: ${body}`,
        data: { type: 'reaction', chatId },
        sound: 'notification.wav',
        badge: 1,
      },
      trigger: null, // inmediata
    });
  } catch { /* silencioso */ }
}

// ── Notificación de Moment nuevo ──────────────────────────────────────────
/**
 * Llama al servidor para que envíe push a todos los contactos del usuario
 * cuando publica un Moment nuevo.
 */
export async function notifyNewMoment(params: {
  momentId: string;
  authorName: string;
  preview?: string;   // texto del moment o descripción
}) {
  try {
    const authToken = await getToken();
    if (!authToken) return;
    await fetch(`${API_BASE}/api/moments/${params.momentId}/notify`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${authToken}`,
      },
      body: JSON.stringify({
        authorName: params.authorName,
        preview: params.preview || tr('xtHaPublicadoUnNuevoMoment'),
      }),
    });
  } catch { /* silencioso */ }
}

// ── Notificación de Story/Estado nuevo ──────────────────────────────────────
/**
 * Llama al servidor para que envíe push a todos los contactos cuando se
 * publica un estado nuevo.
 */
export async function notifyNewStory(params: {
  storyId: string;
  authorName: string;
}) {
  try {
    const authToken = await getToken();
    if (!authToken) return;
    await fetch(`${API_BASE}/api/stories/${params.storyId}/notify`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${authToken}`,
      },
      body: JSON.stringify({ authorName: params.authorName }),
    });
  } catch { /* silencioso */ }
}

// ── Notificación de Live iniciado ────────────────────────────────────────────
/**
 * Llama al servidor para que envíe push urgente a todos los contactos cuando
 * el usuario inicia una transmisión en vivo.
 */
export async function notifyLiveStarted(params: {
  liveId: string;
  hostName: string;
}) {
  try {
    const authToken = await getToken();
    if (!authToken) return;
    await fetch(`${API_BASE}/api/live/${params.liveId}/notify`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${authToken}`,
      },
      body: JSON.stringify({ hostName: params.hostName }),
    });
  } catch { /* silencioso */ }
}

// ── Llamada pendiente guardada por el background task ───────────────────────
// Cuando la app estaba cerrada/suspendida en Android y llegó una llamada,
// el BGTask guarda los datos en AsyncStorage. Al abrir la app, _layout.tsx
// llama a consumePendingCall() para recuperar y navegar a la pantalla de llamada.
export interface PendingCall {
  callId: string;
  callerName: string;
  callerAvatar: string;
  callType: 'audio' | 'video';
  offer: object | null;
  action?: 'answer' | 'reject' | 'end';
  timestamp: number;
}

const PENDING_CALL_KEY = 'egchat_pending_call';
const PENDING_CALL_TTL = 60 * 1000; // 60s — si es más antigua se ignora

export async function consumePendingCall(): Promise<PendingCall | null> {
  try {
    // Android: intentar primero desde SharedPreferences nativo
    // (escrito por FirebaseMessagingService o MainActivity sin depender de JS)
    if (Platform.OS === 'android') {
      const { NativeCallKit } = await import('./native/CallKit');
      const nativeJson = await NativeCallKit.getAndClearPendingCall();
      if (nativeJson) {
        try {
          const parsed = JSON.parse(nativeJson);
          if (parsed?.callId) {
            // También limpiar AsyncStorage por si hay uno antiguo
            await AsyncStorage.removeItem(PENDING_CALL_KEY).catch(() => {});
            return {
              callId:      parsed.callId,
              callerName:  parsed.callerName  || tr('setUser'),
              callerAvatar: parsed.callerAvatar || '',
              callType:    (parsed.callType   || 'audio') as 'audio' | 'video',
              offer:       parsed.offer ? JSON.parse(parsed.offer) : null,
              action:      parsed.action,
              timestamp:   Date.now(),
            };
          }
        } catch { /* JSON malformado — continuar con AsyncStorage */ }
      }
    }

    // Fallback: AsyncStorage (escrito por el BGTask de expo-task-manager)
    const raw = await AsyncStorage.getItem(PENDING_CALL_KEY);
    if (!raw) return null;
    await AsyncStorage.removeItem(PENDING_CALL_KEY);
    const data: PendingCall = JSON.parse(raw);
    if (Date.now() - data.timestamp > PENDING_CALL_TTL) return null;
    return data;
  } catch {
    return null;
  }
}
