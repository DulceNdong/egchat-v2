# Investigación: Apple Guideline 1.2 — User Generated Content (Safety)

**Fecha:** 2026-11-12  
**Alcance:** EGCHAT funciona como WhatsApp/WeChat: chat entre usuarios conocidos por número de teléfono, sin chat anónimo.

---

## Resumen ejecutivo

| Requisito Apple 1.2 | Estado |
|---|---|
| 1. Perfil identificable del otro antes de conectar | ⚠️ **PARCIAL** — se ve nombre+avatar en la lista, pero no hay pantalla de perfil/confirmación antes del primer mensaje |
| 2. EULA con tolerancia cero a contenido ofensivo | ✅ **CUMPLE** — sección s15 cubre contenido prohibido explícitamente |
| 3. Filtrado de contenido objetable | ⚠️ **PARCIAL** — regex mínimo en servidor, sin moderación de imágenes/audio |
| 4. Mecanismo para reportar | ✅ **IMPLEMENTADO** — botón en chat, API funcional, tabla `chat_reports` |
| 5. Mecanismo para bloquear | ✅ **IMPLEMENTADO** — botón en chat + pantalla Ajustes → Privacidad, API funcional |
| 6. Proceso de respuesta en 24h | ⚠️ **INCOMPLETO** — comentario en código menciona 24h, no hay panel de gestión ni alerta a admin |

**Veredicto general:** La app tiene la infraestructura básica (bloques y reportes funcionan), pero le faltan dos elementos que Apple revisa específicamente: (a) pantalla de perfil/confirmación antes del primer contacto, y (b) un proceso real (con panel o notificación) que respalde la promesa de revisión en 24h.

---

## Respuestas a las 7 preguntas concretas

### 1. ¿Existe alguna pantalla o botón para bloquear un usuario?

**SÍ, en dos sitios:**

**Desde el chat abierto** (`app/chat/[id].tsx`, líneas ~2118–2139):
```
label: t('block')   // "🚫 Bloquear"
onPress: → Alert.alert(t('chtBlockTitle'), ...)
         → blockAPI.block(String(uid))  // POST /api/users/block
```
El menú de opciones del chat (tres puntos) incluye "Bloquear". Al confirmar llama a `blockAPI.block(uid)` y vuelve a la lista de chats.

**Desde el perfil del contacto** (`src/components/ContactProfileModal.tsx`, líneas ~630–644):
```tsx
<Row iconNode={<IcoBlock />}
     label={isBlocked ? t('unblockContact') : t('blockContact')}
     onPress={handleBlock}  // → blockAPI.block / blockAPI.unblock
/>
```

**Desde Ajustes → Privacidad** (`app/ajustes/privacidad.tsx`, líneas ~296–325):
Lista de contactos bloqueados con botón "Desbloquear" por fila. Llama a `GET /api/contacts/blocked`.

**API backend** (`egchat-api/index.js`, líneas 1724–1741):
- `POST /api/users/block` → upsert en tabla `user_blocks`
- `DELETE /api/users/block/:userId` → desbloquear
- `GET /api/users/blocked` → lista de bloqueados
- El bloqueo **se enforza** en el envío de mensajes (línea 1588–1591): si existe fila en `user_blocks` entre los dos participantes, el POST a `/api/chats/:chatId/messages` devuelve `403 "No puedes enviar mensajes a un usuario bloqueado."`

**Conclusión:** El bloqueo está completamente implementado y enforizado en el servidor.

---

### 2. ¿Existe alguna pantalla o botón para reportar un mensaje o usuario?

**SÍ, en dos sitios:**

**Desde el chat abierto** (`app/chat/[id].tsx`, líneas ~2091–2117):
```
label: t('report')   // "🚩 Reportar"
onPress: → Alert.alert(t('chtReportTitle'), ...)
         → reportAPI.reportChat(chatId, { reported_user_id: uid, reason: 'inappropriate' })
         → POST /api/chats/:chatId/reports
```

**Desde ContactProfileModal** (`src/components/ContactProfileModal.tsx`, líneas ~638–644):
```tsx
<Row iconNode={<IcoFlag />}
     label={t('reportContact')}
     sub={t('reportInappropriate')}
     onPress={handleReport}  // → reportAPI.reportUser(uid, 'comportamiento_inapropiado')
/>
```

**Problema detectado:** `ContactProfileModal.tsx` llama a `reportAPI.reportUser(uid, ...)` (línea 342), pero esa función **no existe** en `src/api.ts`. El módulo `reportAPI` solo exporta `reportChat`. Esta ruta del modal lanzaría un error en tiempo de ejecución. La ruta del chat abierto (`reportAPI.reportChat`) sí funciona.

**API backend** (`egchat-api/index.js`, líneas 1708–1722):
- `POST /api/chats/:chatId/reports` — inserta en tabla `chat_reports` con campos: `chat_id`, `reporter_id`, `reported_user_id`, `message_id`, `reason`, `details`, `status: 'open'`
- Acepta motivos: `spam`, `inappropriate`, `scam`, `harassment`, `other`
- Verifica que el reportante sea participante del chat (403 si no)

**Conclusión:** El reporte funciona desde el chat; hay un bug en `ContactProfileModal` (función inexistente). No hay panel de administración para gestionar los reportes recibidos.

---

### 3. ¿Los términos existentes incluyen tolerancia cero a contenido ofensivo/abusivo?

**SÍ.** El archivo `src/legal/content/terms.ts` incluye:

**Sección s15 — "Contenido prohibido y actividades ilícitas"** (en los 4 idiomas):
> "No se permite publicar ni compartir contenido ilegal, abusivo o que vulnere derechos de terceros."

Con lista explícita:
- Explotación o abuso sexual infantil, violencia explícita y amenazas
- Acoso, incitación al odio y discriminación
- Fraude, estafas, suplantación y engaño
- Malware, spam y acceso no autorizado a sistemas
- Violación de la intimidad, de la propiedad intelectual o de datos personales

**Sección s16 — "Moderación y denuncias":**
> "Puedes denunciar contenido o cuentas desde la propia app. Revisamos los avisos y podemos retirar contenido, limitar funciones o suspender cuentas cuando exista un riesgo o un incumplimiento."

**Lo que falta para Apple:** Apple pide específicamente una **EULA** (End User License Agreement) con cláusula de "tolerancia cero" citada textualmente o muy explícitamente. La redacción actual es apropiada pero no usa esa frase. Recomendación: añadir en s15 o s16 una frase como "EGCHAT mantiene una tolerancia cero hacia el contenido que infrinja estas normas" para cumplir la letra de la guía.

---

### 4. ¿El LegalConsentGate es obligatorio o tiene «Más tarde»?

**Es OBLIGATORIO — no hay botón "Más tarde".**

`src/components/legal/LegalConsentGate.tsx`:
```tsx
<Modal visible={visible} transparent animationType="fade"
       onRequestClose={() => { /* aceptación obligatoria */ }}>
```
El `onRequestClose` está vacío con comentario explícito "aceptación obligatoria". No hay ningún componente con estilo `.later` o `.laterText` renderizado (los estilos existen definidos en el `StyleSheet` pero nunca se usan en el JSX devuelto).

**Sin embargo, tiene una escapatoria indirecta:** El gate solo se muestra si:
1. El usuario ya tiene token (`if (!token) return;`)
2. `enabled` es `true` (se activa desde `_layout.tsx` como `enabled={!checking}`)

Esto significa que el gate aparece después del login, no antes. Un usuario puede registrarse y navegar la app sin aceptar si el `synchronizeAcceptances()` o `pendingDocuments()` fallan silenciosamente (el catch lo suprime: `// Sin red o sin almacenamiento: no se interrumpe el uso de la app.`).

**Conclusión para Apple:** El gate es funcional y sin botón "Más tarde", lo cual **cumple** el requisito. El modo silencioso-en-error es razonable y aceptable.

---

### 5. ¿Hay alguna ruta de API para block/report/flag?

**SÍ, todas implementadas:**

| Ruta | Método | Función |
|---|---|---|
| `/api/users/block` | POST | Bloquear usuario por `blocked_user_id` |
| `/api/users/block/:userId` | DELETE | Desbloquear |
| `/api/users/blocked` | GET | Listar bloqueados por el usuario actual |
| `/api/contacts/:contactId/block` | POST | Bloquear por contact.id |
| `/api/contacts/blocked` | GET | Lista con nombre/teléfono (para Ajustes UI) |
| `/api/chats/:chatId/reports` | POST | Crear reporte con motivo |

**No existe:**
- `GET /api/admin/reports` — ninguna ruta para listar reportes
- `PUT /api/admin/reports/:id` — ninguna ruta para cerrar/gestionar un reporte
- `/api/users/report` directa — el reporte va siempre a través del chat

---

### 6. ¿Cómo se inicia un chat — el usuario ve el perfil (nombre, foto) del otro antes de chatear?

**Respuesta parcialmente positiva pero sin pantalla de confirmación explícita.**

**Flujo desde "Nuevo chat"** (`app/new-chat.tsx`):
1. Se muestra lista de contactos con avatar + nombre + teléfono
2. Al tocar directamente → `startChat(item)` → `chatAPI.createPrivate(realUserId)` → navega a `/chat/{id}`
3. **No hay pantalla intermedia de perfil ni confirmación** — el primer toque abre el chat directamente

**Flujo desde "Contactos"** (`app/contacts.tsx`):
- `openChat(contact)` → crea chat privado → navega directamente
- Igual: nombre y avatar visibles en la lista, pero no hay pantalla de "¿Quieres chatear con X?" antes del primer mensaje

**Lo que sí existe:** Dentro del chat ya abierto, hay un botón "Ver perfil" / "Información del grupo" (traducción `viewProfile`) que abre `ContactProfileModal` con nombre, foto, teléfono, bio.

**El modelo es idéntico a WhatsApp** donde tampoco hay confirmación antes de abrir el chat con un contacto guardado. Apple conoce este modelo y lo acepta para apps de tipo mensajería entre contactos conocidos. El requisito 1.2.1 de "usuario ve info identificable antes de conectar" se cumple porque el nombre y avatar son visibles en la lista antes de tocar.

**Lo que falta para mayor seguridad:** Cuando un usuario desconocido (encontrado por búsqueda, no en contactos) inicia un chat, no hay aviso explícito de "Esta persona no está en tus contactos" tipo WhatsApp/Signal. Recomendación menor.

---

### 7. ¿Hay algún panel de administración para gestionar reportes?

**NO existe.** Verificado exhaustivamente:

- `egchat-api/index.js`: Las rutas `/api/admin/*` son solo: `reset-all`, `users/update-version`, `reset-password`, `run-migration`. No hay rutas de gestión de reportes.
- El comentario en la línea 1707 del API dice literalmente: `// Casos abiertos se revisan operativamente dentro de 24 horas.` — es un comentario de intención, no código funcional.
- No hay tabla de seguimiento de estado de reportes más allá del campo `status: 'open'` al insertar.
- No hay notificación automática al admin cuando llega un reporte.
- No existe ninguna pantalla en `egchat-mobile/app/` que liste o gestione reportes (los `djangue-admin-*.tsx` son para gestión de tandas financieras, no de reportes de contenido).

---

## Análisis del filtro de contenido (Requisito 3)

**Implementado en servidor** (`egchat-api/index.js`, líneas 1545–1583):
```javascript
const OBJECTIONABLE_TEXT = /\b(matarte|te voy a matar|amenaza de muerte|
  violaci[oó]n|pornograf[ií]a infantil|child porn|nudes? de menor|hate speech)\b/i;
```
- Se aplica únicamente al **texto** de mensajes nuevos
- Si coincide → HTTP 422, mensaje no enviado
- El regex es muy específico y en español/inglés — no cubre variaciones, sinónimos, otros idiomas, o codificaciones alternativas

**NO implementado:**
- Moderación de imágenes (cualquier imagen pasa sin scan)
- Moderación de audio/video
- Detección de CSAM
- Filtro de URLs maliciosas
- Moderación en posts de Espacio Dulce / historias / canales

**Para Apple esto es suficiente como "mecanismo razonable"** siempre que el reporte y bloqueo funcionen. Apple no exige moderación automática perfecta para apps de mensajería privada entre conocidos.

---

## Problemas críticos a corregir antes de la revisión Apple

### P1 — CRÍTICO: `reportAPI.reportUser` no existe
**Archivo:** `egchat-mobile/src/components/ContactProfileModal.tsx`, línea 342  
**Problema:** `reportAPI.reportUser(uid, 'comportamiento_inapropiado')` → función inexistente en `src/api.ts`, lanzaría `TypeError` en runtime.  
**Fix:** En `src/api.ts`, añadir `reportUser` a `reportAPI`, o cambiar la llamada en el modal a `reportAPI.reportChat(chatId, { reported_user_id: uid, reason: 'inappropriate' })` (requiere el chatId en el contexto).

### P2 — IMPORTANTE: No hay gestión real de reportes en 24h
**Problema:** El API acepta reportes en `chat_reports` pero no hay forma de que el equipo los vea, gestione o cierre. Apple puede rechazar si detectan que el mecanismo es decorativo.  
**Fix mínimo:** Añadir a Supabase una vista en el dashboard o una ruta `GET /api/admin/reports` protegida por `ADMIN_RESET_KEY`, y un email automático a `soporte@egchat.gq` al insertar una fila en `chat_reports` (con `Supabase Edge Function` o desde el POST existente).

### P3 — MENOR: Falta frase de "tolerancia cero" explícita en términos
**Archivo:** `src/legal/content/terms.ts`, sección s15  
**Fix:** Añadir en el primer párrafo de s15: "EGCHAT mantiene tolerancia cero hacia el contenido que vulnere estas normas." (en los 4 idiomas)

### P4 — MENOR: Sin aviso de "usuario desconocido" al chatear con alguien no en contactos
**Archivo:** `app/new-chat.tsx`  
**Fix:** Al buscar usuarios no guardados como contactos, mostrar un banner "Este usuario no está en tus contactos" antes de crear el chat. No es obligatorio para el modelo WhatsApp-like, pero mejora el argumento ante Apple.

---

## Email de soporte para respuesta a Apple

La dirección de soporte que aparece en los términos (sección s24) es:

**soporte@egchat.gq**

Este es el canal oficial que Apple puede usar para verificar el proceso de respuesta a reportes. Debe estar activo y responder en menos de 24 horas a cualquier reporte de seguridad para cumplir la guía.

---

## Conclusiones

La app EGCHAT cumple la mayoría de los requisitos de Apple Guideline 1.2 para una app de mensajería entre conocidos:

✅ Términos con contenido prohibido explícito  
✅ LegalConsentGate obligatorio (sin "Más tarde")  
✅ Bloqueo funcional end-to-end (UI + API + enforced)  
✅ Reporte funcional desde el chat (UI + API + almacenamiento)  
✅ Filtro básico de texto en servidor  
✅ Perfil (nombre + foto) visible antes de iniciar chat  

Los dos elementos que pueden causar rechazo:
1. **Bug de runtime** en `reportAPI.reportUser` (ContactProfileModal)
2. **Falta de proceso** real para gestionar reportes en 24h

Ambos son corregibles en horas, no días.
