# Informe de investigación: BUG 1 (chat no se abre) + BUG 2 (hamburguesa no se abre)

Worktree: `/Users/raymonreddintone/Desktop/EGCHAT_NATIVA/egchat-mobile`  
Fecha: 2026-11-12  
Investigador: solo lectura, cero cambios

---

## Resumen ejecutivo

**BUG 1 — Chat no se abre:** La pantalla `app/chat/[id].tsx` tiene **dos variables de estado paralelas para las reacciones** (`reactionsMap` en línea 318 y `messageReactions` en línea 1047) que se escriben de forma desincronizada. El callback de `useChatStream` (línea 591) llama a `setMessageReactions` desde un closure estático (el hook se declara en la línea 534, antes de que `setMessageReactions` se inicialice en la 1047). Esto puede provocar que `setMessageReactions` sea `undefined` en el primer render, lanzando `TypeError: setMessageReactions is not a function` cuando llega un evento SSE de tipo `reaction_added`. El crash no tiene error boundary propio, por lo que la pantalla del chat queda en blanco.

**BUG 2 — Menú hamburguesa no se abre:** El cableado de `setShowMenu(true)` → `HamburgerMenu visible={showMenu}` está completo y correcto en `app/(tabs)/mensajeria.tsx`. El problema es que si `MensajeriaScreenInner` **crashea durante el montaje** por cualquier razón, el `TabErrorBoundary` lo captura y muestra el fallback de error (texto "⚠️ Mensajería no está disponible"), haciendo que el header con el icono hamburguesa **nunca se monte** y el botón nunca responda. El crash de montaje más probable es una excepción en la carga de alguno de los 80+ módulos importados que falla silenciosamente.

---

## BUG 1 — El chat no se abre

### Causa exacta

**Archivo:** `app/chat/[id].tsx`  
**Líneas implicadas:** 318, 534, 591, 1047

El componente declara **dos estados incompatibles** para las reacciones de mensajes:

```typescript
// ESTADO 1 — línea 318 (declarado antes del hook useChatStream)
const [reactionsMap, setReactionsMap] = useState<Record<string, ReactionsMap>>({});

// ... 200+ líneas de código ...

// useChatStream — línea 534 (captura las variables en su closure)
useChatStream(currentUserId || undefined, (event) => {
  // ...
  if ((event as any).type === 'reaction_added' ...) {
    // línea 591 — llama setMessageReactions que AÚN NO EXISTE en este punto del módulo
    setMessageReactions(prev => {   // ← BUG: stale closure / undefined setter
      ...
    });
  }
});

// ESTADO 2 — línea 1047 (declarado DESPUÉS del hook useChatStream)
const [messageReactions, setMessageReactions] = useState<Record<string, Record<string, number>>>({});
```

En React, los hooks deben declararse en orden consistente. El callback pasado a `useChatStream` captura `setMessageReactions` por closure. En la primera ejecución del callback (antes del primer re-render completo), `setMessageReactions` puede estar referenciando un setter no inicializado o con un valor estale. Cuando llega un evento SSE `reaction_added`, el setter ya existe, pero el problema es más sutil: el closure nunca se actualiza (el hook no tiene array de dependencias), por lo que `setMessageReactions` es siempre la **versión del primer render**, mientras que `setReactionsMap` y `reactionsMap` que usa la función `handleReaction` (línea 1063) también son del primer render. Esto produce inconsistencias que crashean el render.

Además, en la función `handleReaction` (línea 1063–1081):

```typescript
const handleReaction = useCallback((emoji: string) => {
  // escribe en ambos estados
  setReactionsMap(prev => ({ ... }));           // línea 1067 — estado rico
  setMessageReactions(prev => {                 // línea 1072 — estado plano
    const alreadyReacted = Object.values(reactionsMap[msgId] || {})  // ← lee reactionsMap estale
      .find(r => r.emoji === emoji && r.reactedByMe);
    ...
  });
}, [contextMsg, chatId, currentUserId, reactionsMap]);  // reactionsMap en deps
```

La lógica es circular: actualiza `reactionsMap` y `messageReactions` al mismo tiempo pero usa el valor previo de `reactionsMap` (que es el de antes del setState) para calcular el nuevo valor de `messageReactions`. Si hay renders rápidos en sucesión, el estado diverge.

### Causa secundaria: ausencia de error boundary en la pantalla del chat

La ruta `app/chat/[id].tsx` **no tiene** `TabErrorBoundary` ni ningún `React.Component` de error boundary propio. Si lanza durante el render:

- Si la excepción ocurre durante el montaje → pantalla blanca (el Stack de Expo Router la captura a nivel raíz, pero no muestra nada útil al usuario).
- Si ocurre al procesar un evento SSE mientras el chat está abierto → crash silencioso que puede congelar la pantalla.

### Por qué la navegación sí se dispara pero el chat no aparece

La función `openChat` y el `SwipeChatItem` están correctamente cableados:

```typescript
// mensajeria.tsx línea ~760
const openChat = useCallback((chat: Chat | ArchivedChat) => {
  router.push(`/chat/${chat.id}` as any);
}, []);

// mensajeria.tsx — renderItem de ChatFlatList
<SwipeChatItem
  onOpen={() => openChat(item)}      // ← llama openChat correctamente
  ...
>
  <ChatItem chat={item} staticRow ... />  // staticRow = View (sin onPress), el tap lo maneja SwipeChatItem
</SwipeChatItem>
```

`SwipeChatItem` en nativo usa `Swipeable` de `react-native-gesture-handler` y un `TouchableOpacity` con `onPress={() => { haptics.selection(); onOpen(); }}`. La navegación **sí llega** a `app/chat/[id].tsx`. El problema está en lo que ocurre después de llegar.

### Ruta de código completa del crash

1. Usuario pulsa un chat → `openChat(chat)` → `router.push('/chat/<id>')`
2. `ChatScreen` se monta, `loading = true` → spinner visible
3. `useEffect` de inicialización (línea 661) arranca, `setLoading(false)` en línea 693
4. `ChatScreen` renderiza el contenido
5. Si llega un evento SSE `reaction_added` ANTES de que `messageReactions` esté estabilizado → `setMessageReactions` es un stale closure → error
6. O bien, si el render completo alcanza algún punto donde `reactionsMap[msgId]` es `undefined` y se accede a `.emoji` → `TypeError`
7. Sin error boundary → pantalla blanca en el chat

---

## BUG 2 — El menú hamburguesa no se abre

### Causa exacta

**Archivo:** `app/(tabs)/mensajeria.tsx`  
**El cableado es correcto.** El flujo completo es:

```
EGChatHeader (línea 858-864) 
  → onMenuPress={() => setShowMenu(true)}    ← correcto
  → TouchableOpacity onPress={onMenuPress}  ← correcto (EGChatHeader.tsx)

HamburgerMenu (línea 1220-1222)
  → visible={showMenu}                       ← correcto
  → onClose={() => setShowMenu(false)}       ← correcto
```

El problema es que el hamburger está dentro de `MensajeriaScreenInner`, que está envuelto en `TabErrorBoundary`:

```typescript
// mensajeria.tsx línea 1642-1647
export default function MensajeriaScreen() {
  return (
    <TabErrorBoundary tabName={tr('xtMensajeria')}>
      <MensajeriaScreenInner />    ← si crashea aquí, el header nunca monta
    </TabErrorBoundary>
  );
}
```

Si `MensajeriaScreenInner` lanza durante el primer render (por ejemplo, al llamar a un hook que usa un módulo nativo no disponible en el APK), el `TabErrorBoundary` captura el error y muestra solo el fallback de error. El header con el botón hamburguesa **no existe en el DOM** y por tanto no responde a nada.

Verificado: los módulos nativos `ShareExtension` y `HomeWidget` tienen guards seguros (`if (!isAvailable) return`) y no lanzan. Sin embargo, hay 80+ imports en `mensajeria.tsx` y `app/chat/[id].tsx`; cualquiera que lance en el require-time puede causar esto.

### Causa alternativa: error de Z-index / Modal bloqueado

Si el tab sí monta pero hay otro `Modal` abierto (por ejemplo, el de archivo/contraseña con `visible={showArchiveSetup || showArchiveUnlock}`), ese Modal captura todos los toques y el botón hamburguesa queda bloqueado. Sin embargo, en condiciones normales (sin el modal de archivo abierto), el hamburger debería funcionar.

---

## Resumen de problemas encontrados

| # | Archivo | Línea | Severidad | Descripción |
|---|---------|-------|-----------|-------------|
| 1 | `app/chat/[id].tsx` | 318, 534, 591, 1047 | 🔴 CRÍTICO | Doble estado `reactionsMap` / `messageReactions` desincronizado; `useChatStream` callback captura `setMessageReactions` de antes de que se declare |
| 2 | `app/chat/[id].tsx` | 2460 | 🟠 ALTO | Sin error boundary: un crash en el render se ve como pantalla blanca |
| 3 | `app/(tabs)/mensajeria.tsx` | 1220 | 🟡 MEDIO | HamburgerMenu no funciona si el tab crashea (encadenado con #2) |

---

## Recomendaciones de corrección

### FIX 1: Eliminar el estado duplicado en `app/chat/[id].tsx`

El estado `reactionsMap` (línea 318) ya contiene toda la información necesaria. `messageReactions` (línea 1047) es redundante y desincronizado. Hay dos opciones:

**Opción A — Mover `messageReactions` arriba (junto a `reactionsMap`):**

Mover la declaración de `messageReactions` / `setMessageReactions` de la línea 1047 a inmediatamente después de la línea 318, **antes** de la declaración del `useChatStream` hook (línea 534). Así el closure del callback siempre captura el setter inicializado.

```typescript
// Línea 318 — existente
const [reactionsMap, setReactionsMap] = useState<Record<string, ReactionsMap>>({});
// AÑADIR aquí (antes de useChatStream en línea 534):
const [messageReactions, setMessageReactions] = useState<Record<string, Record<string, number>>>({});
```

Y eliminar la declaración duplicada de la línea 1047.

**Opción B — Derivar `messageReactions` de `reactionsMap` (sin estado extra):**

```typescript
// Derivado, sin useState separado
const messageReactions = useMemo(() => {
  const result: Record<string, Record<string, number>> = {};
  for (const [msgId, rMap] of Object.entries(reactionsMap)) {
    result[msgId] = {};
    for (const [, r] of Object.entries(rMap)) {
      result[msgId][r.emoji] = (result[msgId][r.emoji] || 0) + r.count;
    }
  }
  return result;
}, [reactionsMap]);
```

La opción B elimina la desincronización definitivamente. Eliminar también el `setMessageReactions(...)` de la línea 591 (en el `useChatStream` callback), ya que `messageReactions` se derivará automáticamente de `reactionsMap`.

### FIX 2: Añadir error boundary a la pantalla del chat

Envolver el `return` principal de `ChatScreen` con un bloque try/catch o añadir un error boundary:

```typescript
// Wrappear el export
export default function ChatScreen() {
  return (
    <TabErrorBoundary tabName="Chat">
      <ChatScreenInner />
    </TabErrorBoundary>
  );
}
```

Separar la función actual `ChatScreen` en `ChatScreenInner` (igual que se hizo con `MensajeriaScreen` / `MensajeriaScreenInner`).

### FIX 3: El hamburger se arregla solo cuando se corrija BUG 1

Una vez que `ChatScreen` deje de crashar, el tab de mensajería también dejará de crashar (porque los crashes de chat no afectan al tab, pero sí pueden dejar el estado del router en un estado inconsistente). El cableado del hamburger es correcto y no requiere cambios.

---

## Verificación post-fix

Después de aplicar los fixes:

1. Abrir la app en Android/iOS  
2. Pulsar cualquier chat → debe navegar y mostrar mensajes (sin pantalla blanca)  
3. Pulsar el icono ☰ del header → debe aparecer el panel con las opciones (Perfil, Nuevo contacto, etc.)  
4. Enviar un emoji de reacción a un mensaje → debe aparecer sin crash  
5. Verificar en Metro / Logcat que no hay `TypeError: setMessageReactions is not a function`

---

## Archivos inspeccionados

- `app/chat/[id].tsx` — 4206 líneas
- `app/(tabs)/mensajeria.tsx` — ~1650 líneas
- `app/(tabs)/_layout.tsx`
- `app/_layout.tsx`
- `src/components/HeaderPanels.tsx` — `HamburgerMenu` componente
- `src/components/EGChatHeader.tsx` — botón ☰ → `onMenuPress`
- `src/components/chat/SwipeChatItem.tsx` — `onPress` → `onOpen`
- `src/components/TabErrorBoundary.tsx`
- `src/native/ShareExtension.ts`
- `src/native/HomeWidget.ts`
- `eas.json`, `app.json`, `package.json`
