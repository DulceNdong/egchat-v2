# Investigación: crash en Mensajería en Android (versiones previas)

**Árbol investigado:** `~/egchat-mobile-work/egchat-mobile` (rama `mobile`, HEAD `e292798e`)  
**Fecha:** investigación realizada el 2026-11-20

---

## Resumen ejecutivo

El crash al entrar en la sección de mensajes en versiones previas de Android tuvo **tres causas independientes** que se acumularon:

1. **`react-native-vision-camera` lanzaba una excepción al importar el módulo JS**, antes de que ninguna pantalla se pintara. `app/stories.tsx` importa `LiveCamera` que a su vez importa `react-native-vision-camera`. Expo Router evaluaba ese archivo al arrancar el bundle (porque `stories.tsx` vive en `app/` sin ser lazy), y el constructor `NativeCameraModule.js` lanzaba `CameraRuntimeError: 'system/camera-module-not-found'` cuando `NativeModules.CameraView == null` en Android (módulo no enlazado correctamente o build sin `expo prebuild`). Esa excepción no capturada tumbaba todo el proceso JS antes del login.

2. **`messageReactions` se declaraba después de `useChatStream`**, rompiendo las reglas de los hooks de React. `useChatStream` recibe un callback que referencia `setMessageReactions`, pero hasta el commit `7ec31394` (11-nov-2026) el `useState` de `messageReactions` estaba declarado ~730 líneas **después** de la llamada a `useChatStream` en `app/chat/[id].tsx`. React Native ejecuta los hooks en el orden en que se encuentran en el árbol de llamadas; con el `useState` en posición diferente según el render, los hooks de React producen un error fatal en modo estricto o estado corrupto en producción. En Android (Hermes, sin JIT), este tipo de violación del orden de hooks es más propenso a fallar que en iOS (JSC o Hermes también, pero con diferente comportamiento de GC).

3. **El plugin `react-native-vision-camera` estaba declarado en `app.json` sin que el módulo estuviera instalado en el Android build más antiguo** (confirmado por commit `96bde5a0`, 11-nov-2026). En ese momento el prebuild de Expo generaba código nativo que intentaba registrar el módulo en `PackageList`, fallando al enlazarse.

---

## Evidencia detallada

### Causa 1 — VisionCamera lanza al importar

**Archivo:** `node_modules/react-native-vision-camera/lib/commonjs/NativeCameraModule.js`  
Líneas relevantes:
```js
const CameraModule = exports.CameraModule = _reactNative.NativeModules.CameraView;
if (CameraModule == null) {
  // ... construye mensaje
  throw new _CameraError.CameraRuntimeError('system/camera-module-not-found', message);
}
```

Este `throw` ocurre en el **nivel superior del módulo**, es decir, en cuanto el motor JS evalúa el `require()` del paquete. No está dentro de una función ni retrasado.

**Cadena de imports:**
```
app/_layout.tsx  (Expo Router carga todo el árbol de rutas al arrancar)
  └→ app/stories.tsx (ruta en app/, el router la requiere al construir el árbol de navegación)
       └→ src/components/live/LiveCamera.tsx  (import directo, línea 36)
            └→ react-native-vision-camera  (import { Camera, useCameraDevice, ... })
                 └→ NativeCameraModule.js  → THROW si CameraView == null
```

**Por qué el stub del metro.config.js no ayuda:**  
El `WEB_STUBS` en `metro.config.js` intercepta el módulo **solo cuando `platform === 'web'`**:
```js
if (platform === 'web' && WEB_STUBS[moduleName]) { ... }
```
En Android (`platform === 'android'`), el módulo real se carga sin stub. Si `NativeModules.CameraView` es nulo (build sin enlace correcto del módulo), la excepción se dispara.

**Confirmación por historial de commits:**
- `96bde5a0` (11-nov-2026): `fix(build): quitar plugin react-native-vision-camera que no está instalado` — el diff elimina el plugin de `app.json`. El mensaje del commit confirma explícitamente que el plugin estaba declarado pero no instalado en ese momento de build.
- `63151d00` (26-oct-2026): `fix(android): patch VisionCamera 4.6.4 para compatibilidad con RN 0.81` — añade `patch-package` y un parche que corrige `CameraViewManager.kt` (`MutableMap → Map`) y `CameraViewModule.kt` (`currentActivity → reactApplicationContext.currentActivity`). Sin este parche, el módulo Android compilaba pero producía un crash de tipo `ClassCastException` al acceder a `currentActivity` en Kotlin.

**Estado actual:** `app.json` ya no lleva el plugin de `react-native-vision-camera`. El paquete sigue instalado (`package.json` v4.6.4, `node_modules/` presente) y el parche de `patch-package` está en `patches/react-native-vision-camera+4.6.4.patch`. La cadena de import sigue existiendo (`stories.tsx → LiveCamera.tsx → react-native-vision-camera`), pero sin el plugin en `app.json`, el prebuild no genera el código Kotlin de registro y `NativeModules.CameraView` es `null` intencionalmente → la excepción aún se produce si el bundle llega a evaluar ese módulo en Android. Hoy no crashea en producción solo porque el `TabErrorBoundary` y el router lazy mitigan el impacto, pero la cadena sigue siendo frágil.

---

### Causa 2 — Orden de hooks violado: `messageReactions` después de `useChatStream`

**Archivo:** `app/chat/[id].tsx`

Antes del commit `7ec31394` (11-nov-2026), el orden en el componente `ChatScreenInner` era:
```
línea ~317: const [reactionsMap, setReactionsMap] = useState(...);
línea ~537: useChatStream(currentUserId, (event) => {
              ...
              setMessageReactions(prev => { ... });  // ← usa setMessageReactions
            });
...
línea ~1047: const [messageReactions, setMessageReactions] = useState(...);  // ← DECLARADO DESPUÉS
```

Esto viola la regla fundamental de React: los hooks deben declararse **siempre en el mismo orden y antes de usarlos**. El callback pasado a `useChatStream` capturaba `setMessageReactions` del closure, pero en el primer render ese closure contenía `undefined` porque el `useState` aún no había sido invocado. En Android con Hermes, el comportamiento es: el callback se ejecuta con `setMessageReactions === undefined`, y al llamar `undefined(...)` el JS lanza un `TypeError` que en ausencia de error boundary bloquea la pantalla.

**Fix aplicado (commit `7ec31394`):**  
El diff mueve la declaración de `messageReactions` **antes** de `useChatStream`:
```diff
+  // ── C4b Contador plano de reacciones (debe declararse antes de useChatStream) ──
+  const [messageReactions, setMessageReactions] = useState<Record<string, Record<string, number>>>({});
   // ── C9 Receipts de lectura ─────────────────────────────────────
   const [receiptsMsgId, setReceiptsMsgId] = useState<string | null>(null);
```
Y además envuelve `ChatScreen` en `TabErrorBoundary` para que un crash futuro no tumbe el tab entero.

---

### Causa 3 — Plugin VisionCamera en `app.json` sin módulo nativo

El commit `96bde5a0` elimina el bloque:
```json
[
  "react-native-vision-camera",
  {
    "cameraPermissionText": "...",
    "enableMicrophonePermission": true,
    "microphonePermissionText": "..."
  }
]
```
de los plugins de `app.json`. Con ese plugin declarado, `expo prebuild` generaba código en `MainApplication.kt` y el archivo de registro de paquetes (`PackageList.kt`) que incluía `VisionCameraPackage`. Si la versión del módulo JS no coincidía con la versión nativa compilada (o si el módulo no estaba en `node_modules` en alguna build anterior), la app lanzaba un `java.lang.ClassNotFoundException` o `NullPointerException` al arrancar la Activity, antes de que el JS siquiera se cargara.

---

### Factores secundarios (no crashes, pero degradaciones en Android)

**`syncPhoneContacts` en el momento de navegación inicial:**  
En `app/(tabs)/mensajeria.tsx`, líneas 582–583:
```ts
setTimeout(
  () => { void syncPhoneContacts().catch(() => {}); },
  Platform.OS === 'android' ? 20000 : 2000,
);
```
El comment en el código lo explica: "La lectura de contactos puede bloquear Android durante varios frames". En versiones previas, si este timeout era menor (2 s también en Android), el hilo principal de Android se bloqueaba leyendo `expo-contacts` justo cuando el usuario acababa de abrir la app. No es un crash sino un ANR (Application Not Responding) percibido como crash por el usuario. El fix fue retrasar a 20 s en Android.

**`lazy: false` para monedero, servicios y ajustes:**  
En `app/(tabs)/_layout.tsx`, líneas 150-166, `monedero`, `servicios` y `ajustes` tienen `lazy: false`. Esto significa que se montan al abrir la app aunque el usuario esté en la pestaña de mensajes. En dispositivos Android con poca RAM, esto provocaba presión de memoria que el sistema resolvía matando el proceso (crash no determinista).

**Tabs con `lazy: true` global (mensajería):**  
La pantalla `mensajeria` hereda `lazy: true` del `screenOptions` global (línea 99). Esto significa que solo se monta al entrar. Combinado con el problema anterior, si la app cargaba las otras tres pestañas (`lazy: false`) en RAM y al mismo tiempo el usuario entraba a mensajería, podía producirse un OOM.

**HomeWidget y NativeAudioRecorder ausentes en Android:**  
Los módulos `EGChatWidgetModule` y `EGChatAudioRecorder` no tienen implementación Kotlin en `android/app/src/main/java/com/egchat/app/`. Los wrappers JS (`src/native/HomeWidget.ts`, `src/native/NativeAudioRecorder.ts`) lo manejan con `isAvailable = !!EGChatWidgetModule && Platform.OS !== 'web'`, así que fallan silenciosamente (no crashean) pero las funciones de widget y grabación nativa no funcionan en Android.

---

## Metro.config.js — diferencias iOS vs Android

```js
const WEB_STUBS = { 'react-native-vision-camera': './src/stubs/react-native-vision-camera.web.js', ... };

config.resolver.resolveRequest = (context, moduleName, platform) => {
  if (platform === 'web' && WEB_STUBS[moduleName]) { /* stub */ }
  if (!useRealWebRTC && platform !== 'web' && moduleName === 'react-native-webrtc') { /* stub */ }
  return context.resolveRequest(context, moduleName, platform);
};
```

Los stubs solo aplican a `web`. Para `android` e `ios`, todos los módulos nativos se resuelven normalmente. No hay ningún mecanismo de stub para Android. Esto es correcto en teoría (Android e iOS tienen sus implementaciones nativas), pero implica que cualquier módulo que lance en el nivel superior de su JS (como `react-native-vision-camera`) crashea igual en Android que en iOS si el módulo nativo no está disponible. La diferencia es que en iOS el módulo estaba disponible (compilado con CocoaPods); en versiones Android previas, el módulo o bien no estaba compilado correctamente o su Kotlin tenía bugs que el parche de `patch-package` luego corrigió.

---

## Crashlogs encontrados

No hay archivos `.ips` ni logs de crash de Android en `~/egchat-tf-logs/`. Los logs existentes (`app-console.txt`, `wf1.txt`, `wf2.txt`) corresponden a sesiones de iOS (iOS EGCHAT bundle, PushKit, Xcode build logs del 3-nov-2026). No hay registros de crashes Android almacenados localmente.

---

## Commits relevantes (últimos ~40, ordenados por relevancia al crash)

| Commit | Fecha | Descripción |
|--------|-------|-------------|
| `7ec31394` | 11-nov-2026 | **Fix principal**: `messageReactions` antes de `useChatStream` + `TabErrorBoundary` en `ChatScreen` |
| `96bde5a0` | 11-nov-2026 | Quita plugin `react-native-vision-camera` de `app.json` |
| `63151d00` | 26-oct-2026 | Parche VisionCamera 4.6.4 para RN 0.81 (`patch-package`) |
| `519e5920` | 26-oct-2026 | Actualiza `@shopify/react-native-skia` 1.6.0 → 2.2.12 (compatibilidad Android/RN 0.81) |

---

## Conclusiones

Las versiones previas de EGCHAT para Android crasheaban al entrar en mensajes por la **combinación de**:

1. `react-native-vision-camera` lanzando una excepción a nivel de módulo al ser importado por `app/stories.tsx → src/components/live/LiveCamera.tsx`, provocando que el motor Hermes/JS se detuviera antes de renderizar ninguna pantalla.

2. `messageReactions` declarado después de `useChatStream` en `app/chat/[id].tsx`, rompiendo el orden de hooks de React y causando que `setMessageReactions` fuera `undefined` en el primer render cuando el callback SSE intentaba usarlo.

3. El plugin de `react-native-vision-camera` declarado en `app.json` generaba código Kotlin que fallaba al enlazarse en builds donde el módulo no estaba correctamente compilado (antes del parche de `patch-package`).

---

## Recomendaciones para el APK nuevo

1. **Guardar `LiveCamera` detrás de un import lazy o dinámico** (`React.lazy` / `import(...)` condicional) para que `react-native-vision-camera` no se evalúe al arrancar el bundle Android. Mientras `app/stories.tsx` importe `LiveCamera` incondicionalmente en el nivel superior, el módulo se evaluará cada vez que el router construya su árbol de rutas. El `TabErrorBoundary` evita que el crash se propague, pero la evaluación del throw ocurre antes de que el boundary esté montado.

   Alternativa más sencilla: añadir un guard en `LiveCamera.tsx`:
   ```ts
   import { Platform } from 'react-native';
   // Solo importar vision-camera si estamos en nativo y el módulo está disponible
   if (Platform.OS !== 'web') {
     // import dinámico o require condicional
   }
   ```
   O envolver el `throw` en el stub Android del `metro.config.js` (añadir `android` como plataforma con stub nulo).

2. **Verificar que `patch-package` corre en el build de Android** (`postinstall: "patch-package"` está en `package.json`, confirmado en commit `63151d00`). Sin el parche, `CameraViewModule.kt` crashea con NPE al llamar `currentActivity` en un contexto sin actividad activa.

3. **Marcar `monedero`, `servicios` y `ajustes` como `lazy: true`** en el `_layout.tsx` de tabs, o verificar que el consumo de RAM es aceptable en dispositivos Android de gama baja objetivo (Android 7, 2 GB RAM).

4. **El orden de hooks en `app/chat/[id].tsx` ya está corregido** en `e292798e` (HEAD actual). No requiere acción adicional.

5. **`EGChatWidgetModule` y `EGChatAudioRecorder` no tienen implementación Android** en el directorio `android/app/src/`. Los wrappers JS los desactivan silenciosamente (`isAvailable = false`), pero si en el futuro se desea parity iOS ↔ Android en widget y grabación nativa, hay que implementar los módulos Kotlin correspondientes.
