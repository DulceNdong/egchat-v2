# Auditoría EGChat — Fase 1: Análisis para EGChat Business

> Fecha: 2026-12-02 · Investigación de solo lectura · Sin modificaciones al código

---

## Resumen ejecutivo

EGChat es una aplicación móvil React Native / Expo (SDK 54, RN 0.81.5) con backend Node.js en Render y base de datos Supabase (PostgreSQL). El sistema tiene **50+ tablas**, un API de más de 11.000 líneas, un sistema de billetera con libro mayor doble entrada, KYC, llamadas VoIP, Djangue, historias/momentos/lives, y un módulo de monetización interno (`/app/monetizacion/`) que gestiona empresas, taxistas y barcos. También existe ya una pantalla `business-profile.tsx` básica con catálogo de productos.

La arquitectura es sólida para agregar EGChat Business. Los riesgos principales son: (1) la falta de una tabla `businesses` dedicada en el esquema de producción —`monetizacion_empresas` existe pero es interna del operador, no para empresas externas—, (2) la ausencia de `company_id` en `users`, y (3) el sistema de roles de usuario plano (`role` no existe en `users`, solo en `admin_users`).

---

## 1. Arquitectura general

### 1.1 Estructura de carpetas `egchat-mobile/`

```
egchat-mobile/
├── app/                      # Rutas Expo Router
│   ├── (auth)/               # login, register, forgot-password
│   ├── (tabs)/               # mensajeria, monedero, servicios, ajustes, lia (tabs principales)
│   ├── ajustes/              # perfil, privacidad, seguridad, notificaciones, legal, ...
│   ├── call/                 # pantalla de llamada activa [callId].tsx
│   ├── chat/                 # conversación [id].tsx
│   ├── educacion/            # módulo escuelas
│   ├── kyc/                  # flujo KYC paso a paso
│   ├── monetizacion/         # dashboard operador: empresas, taxis, barcos, monedero
│   ├── servicios/            # sub-rutas de servicios (escuelas, etc.)
│   ├── djangue-*.tsx         # todas las pantallas de Djangue
│   ├── business-profile.tsx  # perfil empresarial (básico, AsyncStorage local)
│   └── mini-apps.tsx         # tienda de mini-apps
├── src/
│   ├── api.ts                # cliente HTTP con todos los endpoints
│   ├── components/           # UI components (chat, kyc, monetizacion, home, settings...)
│   ├── config/               # walletConfig.ts
│   ├── miniapps/             # miniAppsStore.ts, MiniAppIcon, MiniAppRuntime
│   ├── services/             # kyc, kycEncryption, paymentGateway, limits, e2e, ...
│   ├── store/                # appStore.ts (clima + notificaciones), kycStore.ts
│   ├── stubs/                # web stubs para módulos nativos
│   ├── theme/                # colors, typography, spacing, ThemeContext
│   ├── translations.ts       # i18n ES/FR/EN/PT (~3300 claves)
│   ├── types/                # chat.ts, monetizacion.ts
│   └── utils/                # avatarStorage, phonePlan, walletQr, ...
├── assets/                   # imágenes, íconos, sonidos
├── ios/                      # proyecto Xcode (3 targets: EGCHAT, NotifService, Share)
├── android/                  # proyecto Android
└── migrations/ (en egchat-api/)  # archivos SQL aplicados en Supabase
```

### 1.2 Archivos de configuración

| Archivo | Contenido relevante |
|---|---|
| `app.json` | Expo SDK, `bundleIdentifier: com.jallzstores.egchat`, `updates.url` apunta a proyecto `6ec282e1` (organización), `extra.apiUrl: https://egchat-api-xlxj.onrender.com` |
| `eas.json` | Perfiles: development, preview, testflight, production. Canal OTA por perfil. `autoIncrement: local` |
| `metro.config.js` | Configuración Metro con stubs web nativos |
| `tsconfig.json` | TypeScript estricto |

### 1.3 Versiones

- Expo SDK: 54.0.37
- React Native: 0.81.5
- NativeWind: versión 4 (Tailwind para RN — principalmente en componentes nuevos)
- Expo Router: v4
- Node.js API: Express 4.x

---

## 2. Autenticación y usuarios

### 2.1 Flujo de autenticación

**Endpoints usados:**
```
POST /api/auth/register   → { phone, full_name, password, avatar_url? } → { token, user }
POST /api/auth/login      → { phone, password } → { token, user }
GET  /api/auth/me         → Bearer token → user completo
POST /api/auth/logout     → marca offline
POST /api/auth/setup-pin  → configura PIN de billetera
POST /api/auth/verify-pin → verifica PIN
```

El token es JWT (`expiresIn: '30d'`), firmado con `JWT_SECRET`. Se guarda en `SecureStore` en nativo y `localStorage` en web. Hay un `SessionManager` singleton que persiste la sesión localmente.

### 2.2 Campos de la tabla `users` (inferidos del código)

La tabla `users` en Supabase tiene estos campos confirmados en el código:

```sql
users (
  id              uuid PRIMARY KEY,
  phone           varchar(20),     -- normalizado a E.164 con índice único phone_key()
  full_name       text,
  password_hash   text,
  avatar_url      text,
  banner_url      text,            -- se ve en PUT /api/auth/profile
  online_status   boolean,
  last_seen       timestamptz,
  last_login      timestamptz,
  app_version     text,
  e2e_public_key  text,            -- clave pública para cifrado E2E
  pin_hash        text,            -- PIN del monedero hasheado
  wallet_kyc_status  text,         -- 'none' | 'pending' | 'approved' | 'rejected' | 'suspended'
  wallet_kyc_reject_reason text,
  deleted_at      timestamptz,     -- borrado lógico
  created_at      timestamptz
)
```

**Índice único:** `uix_users_phone_key` sobre `public.phone_key(phone)` — garantiza un número = una cuenta.

### 2.3 Rol, `company_id`, `business_type`

**No existen** los campos `role`, `company_id`, ni `business_type` en la tabla `users`.

La tabla `admin_users` (separada) tiene:
```sql
admin_users (
  id            uuid,
  email         text,
  password_hash text,
  role          text,    -- 'super_admin' | 'kyc_reviewer' | etc.
  entity        text,    -- entidad a la que pertenece el admin
  is_active     boolean,
  last_login    timestamptz
)
```

Los tokens de admin se firman con `type: 'admin'` y se verifican por `requireAdmin()`. Un token de usuario normal nunca pasa el `requireAdmin`.

### 2.4 Zustand / stores de auth

**No hay un Zustand store de auth.** El estado de sesión se maneja mediante:
- `SessionManager` singleton (`src/sessionManager.ts`) — persiste en `AsyncStorage`
- `useAppStore` (`src/store/useAppStore.ts`) — solo clima + notificaciones in-app
- `src/store/kycStore.ts` — estado del flujo KYC en progreso

---

## 3. EGPay / billetera

### 3.1 Tablas de billetera

```sql
wallets           → user_id, balance, currency (saldo actual)
transactions      → historial legacy (tipo, amount, currency, user_id, description, method)
ledger_accounts   → plan de cuentas (code, name, account_type, currency, user_id, is_system)
ledger_journals   → asientos contables (doble entrada, concept, reference, user_id)
ledger_entries    → líneas de asiento (journal_id, account_id, entry_type, amount)
ledger_approvals  → segunda firma para asientos de alto valor
ledger_wallet_reconciliation_v → vista de conciliación
recharge_codes    → códigos de recarga (code, amount, currency, is_used)
payment_transactions → pasarela de pago externa (tabla aún NO creada en prod con WALLET_MODE≠live)
```

### 3.2 Endpoints de billetera

```
GET  /api/wallet/balance             → saldo actual
GET  /api/wallet/transactions        → historial paginado
POST /api/wallet/transfer            → transferencia directa (legacy)
POST /api/wallet/transfer/pending    → transferencia pendiente de aceptación
POST /api/wallet/transfer/accept/:id → el receptor acepta
POST /api/wallet/transfer/cancel/:id → cancelar
GET  /api/wallet/pending-transfers   → lista entrantes/salientes
POST /api/wallet/deposit             → depósito (sandbox)
POST /api/wallet/withdraw            → retiro (sandbox)
POST /api/wallet/recharge-code       → canjear código
GET  /api/wallet/ledger/accounts     → plan de cuentas (admin)
GET  /api/wallet/ledger/journals     → asientos del usuario
POST /api/wallet/ledger/journals     → crear asiento (admin)
POST /api/wallet/ledger/journals/:id/approve  → segunda firma (admin)
POST /api/wallet/ledger/journals/:id/reverse  → revertir (admin)
GET  /api/wallet/ledger/reconciliation → conciliación (admin)
GET  /api/wallet/summary             → resumen financiero
GET  /api/wallet/limits              → límites configurados
POST /api/wallet/hold                → retención de fondos
```

### 3.3 Pantallas del cliente

- `app/(tabs)/monedero.tsx` — pantalla principal del monedero
- `src/components/WalletModals.tsx` — modales de transferencia, depósito, retiro
- `src/services/paymentGateway.ts` — integración pasarela
- `src/services/walletPin.ts` — gestión del PIN
- `src/services/limits.ts` — límites por tipo de transacción
- `app/historial-completo.tsx` — historial completo de transacciones

### 3.4 Estado del módulo

`MONEY_OPERATIONS_ENABLED = true` pero `MONEY_TRANSACTIONS_ENABLED = false` en `src/config/walletConfig.ts`. Las transferencias están en modo demo/sandbox. `WALLET_KYC_REQUIRED = false`.

---

## 4. Menú hamburguesa y Mini Apps

### 4.1 Menú hamburguesa

**Componente:** `src/components/HeaderPanels.tsx` → `HamburgerMenu`

Es un dropdown top-right que aparece sobre el header de cada pestaña. Items hardcodeados:

```typescript
const items = [
  { id: 'perfil',         label: 'Mi Perfil' },
  { id: 'nuevo-contacto', label: 'Nuevo contacto' },
  { id: 'crear-grupo',    label: 'Crear grupo' },
  { id: 'escanear-qr',    label: 'Escanear QR' },
  { id: 'business',       label: 'Perfil empresarial' },  // → /business-profile
  { id: 'broadcast',      label: 'Broadcast' },
  { id: 'contactos',      label: 'Mis contactos' },
  { id: 'salir',          label: 'Cerrar sesión' },
]
```

**Cómo añadir una nueva entrada:** agregar un objeto al array `items` en `HamburgerMenu`, añadir su icono SVG en el `switch` de `MenuIcon`, y añadir su ruta en el `switch` de `handlePress`.

### 4.2 Mini Apps existentes

**Archivo:** `src/miniapps/miniAppsStore.ts`

```typescript
// Catálogo en MINI_APPS[]
djangue      → nativo: /mi-djangue          (finanzas)
mitaxi       → nativo: /mitaxi              (transporte)
cemac        → nativo: /cemac               (finanzas)
supermercado → nativo: /(tabs)/servicios    (compras)
servicios_gov → nativo: /(tabs)/servicios   (gobierno)
seguros      → nativo: /seguros-salud       (servicios)
apuestas     → nativo: /apuestas            (ocio)
ocio         → nativo: /ocio                (ocio)
barcos       → nativo: /barcos              (transporte)
```

Cada `MiniApp` tiene: `id, name, description, icon, accentColor, url, category, permissions, verified, developer`.

**Cómo añadir una nueva Mini App:**

1. Agregar objeto al array `MINI_APPS` en `src/miniapps/miniAppsStore.ts`
2. Si es nativa, agregar su ruta a `NATIVE_MINI_APP_ROUTES` en `app/mini-apps.tsx`
3. Si es una URL web, se abre en `app/mini-app-player.tsx` vía WebView
4. Para "Empresas y Comercios": agregar con id `empresas_directorio`, category `services`, ruta nativa a la nueva pantalla de directorio

### 4.3 Pantalla de mini-apps

`app/mini-apps.tsx` — grid con búsqueda y filtro por categoría. Muestra recientes y favoritos persistidos en `AsyncStorage`.

---

## 5. Sistema de chats

### 5.1 Tablas

```sql
chats (
  id, type ('private'|'group'), name, avatar_url,
  created_by, group_type,  -- 'djangue' cuando es un chat de tanda
  updated_at
)
chat_participants (
  chat_id, user_id, full_name, avatar_url, phone,
  wallpaper_type, wallpaper_value, wallpaper_settings,
  muted_until
)
messages (
  id, chat_id, sender_id, text, type, file_url, album_urls,
  reply_to, forwarded_from, edited, edit_history,
  scheduled_at, view_once, expires_at,
  created_at, client_ref
)
message_reads (message_id, user_id, read_at)
message_deletions (message_id, user_id, deleted_at)
```

### 5.2 Tipos de chat

- `type: 'private'` — conversación 1:1
- `type: 'group'` — grupo con nombre y avatar
- `group_type: 'djangue'` — chat vinculado a una tanda (creado por `POST /api/djangue/:id/ensure-chat`)

**No existe** aún un tipo de chat empresarial.

### 5.3 Funcionalidades de mensajes

Texto, imagen, vídeo, audio (PTT), archivo, contacto, ubicación, ubicación en vivo, álbum, encuestas, stickers, mensajes efímeros, mensajes programados, mensajes de solo lectura (view-once), edición, reenvío, reacciones, respuesta, menciones.

### 5.4 Tiempo real

SSE (`GET /api/chat/stream`) para mensajes en tiempo real. Supabase Realtime (`src/realtimeBus.ts`) como canal alternativo.

---

## 6. Panel de administración existente

### 6.1 Ubicación del panel admin

El panel de administración actual opera sobre **rutas HTTP sin pantalla en el cliente móvil**:

| Ruta | Descripción |
|---|---|
| `POST /auth/admin/login` | Login con email/contraseña → token `type: 'admin'` |
| `GET  /auth/admin/me` | Datos del admin autenticado |
| `GET  /admin/kyc/stats` | Estadísticas KYC |
| `GET  /admin/kyc/pending` | Lista de verificaciones pendientes |
| `POST /api/kyc/review` | Aprobar/rechazar/suspender un KYC |
| `GET  /api/kyc/pending` | Alias del anterior |
| `GET  /api/admin/reports` | Reportes de chat |
| `PATCH /api/admin/reports/:id` | Moderar un reporte |
| `POST /api/admin/reset-all` | Reset masivo (key `x-admin-key`) |
| `POST /api/admin/reset-password` | Reset contraseña por admin |
| `POST /api/admin/users/update-version` | Forzar versión de app |
| `POST /api/admin/run-migration` | Ejecutar SQL (temporal) |

También existe el módulo `app/monetizacion/` con rutas:
- `app/monetizacion/index.tsx` — dashboard con gráficos de ingresos
- `app/monetizacion/empresas.tsx` — gestión de empresas proveedoras
- `app/monetizacion/taxis.tsx` — gestión de taxistas
- `app/monetizacion/barcos.tsx` — gestión de operadores marítimos
- `app/monetizacion/monedero.tsx` — movimientos del monedero
- `app/monetizacion/perfil-financiero.tsx` — perfiles de usuarios
- `app/monetizacion/perfil-negocio.tsx` — perfiles de negocios

Estas pantallas están **protegidas solo en el cliente** (no se comprueba rol en el API al leer `monetizacion_*`).

### 6.2 Roles de administración

En `admin_users.role` pueden existir valores como `'super_admin'`, `'kyc_reviewer'`, `'entity'` (empresa). No hay un enum forzado en el código para los roles.

### 6.3 Panel web existente

Hay un directorio `dist/admin/` en `egchat-mobile/dist/` (compilación estática) que sugiere un panel web admin ya generado con Expo, pero no es una SPA independiente de administración.

---

## 7. Perfil de usuario y empresa

### 7.1 Campos de perfil del usuario

Desde `app/ajustes/perfil.tsx` y los endpoints se ve que el perfil incluye:
```
phone, full_name, avatar_url, banner_url,
country (guardado como 'región'), address, gender (guardado en campo genérico)
```

La pantalla de perfil (`PUT /api/auth/profile`) solo envía `{ full_name, avatar_url, banner_url }`. Los campos `address`, `country`, `gender` se guardan localmente en `CFG` (AsyncStorage preferences) o en `user_preferences`.

### 7.2 Tablas empresariales existentes

**En el esquema de Supabase (confirmadas):**

```sql
-- Gestión operador (EGChat como empresa, no clientes empresa)
monetizacion_empresas (
  id, nombre, responsable, email, telefono, tipo_servicio,
  cuota_mensual, comision_pct, total_ventas_mes, estado_pago, activa,
  fecha_registro, created_at, updated_at
)

monetizacion_empresa_ingresos (
  id, empresa_id, tipo, monto, descripcion, mes, anio, fecha
)

monetizacion_taxistas (
  id, user_id, nombre, apellido, telefono, num_licencia, num_matricula,
  marca_vehiculo, modelo_vehiculo, color_vehiculo, foto_url,
  fecha_venc_carnet, fecha_venc_seguro, fecha_venc_revision_tecnica,
  activo, verificado, ...
)

monetizacion_taxista_viajes (...)
monetizacion_barcos (...)
```

**En `business-profile.tsx` (solo AsyncStorage local, sin tabla):**
```typescript
interface BusinessProfile {
  name, category, description, phone, email, website, address, avatar, verified
}
interface CatalogItem {
  id, name, price, currency, description, image, available
}
```

**No existe** una tabla `businesses`, `business_registrations`, ni `companies` en el esquema actual para empresas externas (clientes de EGChat Business).

### 7.3 KYC reutilizable

El sistema KYC está completo para verificación de personas físicas:

```sql
kyc_verifications (
  id, user_id, status (draft|submitted|under_review|approved|rejected|suspended),
  full_name, birth_date, nationality, gender, address, city, occupation,
  doc_type (dni|passport|residence_permit), doc_number, doc_expiry,
  doc_front_url, doc_back_url, selfie_url,
  reviewer_id, reviewer_notes, rejection_reason,
  risk_level, submitted_at, reviewed_at
)
```

Los documentos se suben al bucket privado `kyc-docs` en Supabase Storage. Este flujo se puede **reutilizar o extender para verificación empresarial** (documentos de empresa: RUC, licencia comercial, etc.).

---

## 8. Notificaciones y push

### 8.1 Sistema multicapa

| Canal | Mecanismo | Tabla |
|---|---|---|
| Tiempo real (app abierta) | SSE `GET /api/chat/stream` | — |
| Push estándar | Expo Push / FCM / APNs | `expo_push_tokens` |
| Push VoIP (llamadas) | APNs VoIP + PushKit | `expo_push_tokens` (token_type='voip') |
| Notificaciones in-app | `appStore.ts` (singleton) | — (en memoria) |

### 8.2 Tabla de tokens

```sql
expo_push_tokens (
  user_id, token, token_type ('expo'|'fcm'|'apns'|'voip'),
  device_id, is_active, platform, updated_at
)

push_subscriptions (
  user_id, endpoint, auth, p256dh, ...  -- web push (PWA)
)
```

### 8.3 Endpoints

```
POST /api/push/register-expo-token    → registrar token Expo/FCM/APNs
POST /api/push/register-voip-token   → registrar token VoIP
GET  /api/push/my-subscriptions      → mis suscripciones
GET  /api/push/check/:phone          → comprobar token de un usuario
GET  /api/push/voip-status           → estado del servicio VoIP
```

---

## 9. Inventario de tablas

Tablas confirmadas en `index.js` vía `.from('tabla')`:

| Tabla | Propósito |
|---|---|
| `users` | Usuarios del sistema (autenticación, perfil) |
| `wallets` | Saldo EGPay por usuario |
| `transactions` | Historial de transacciones legacy |
| `ledger_accounts` | Plan de cuentas (libro mayor) |
| `ledger_journals` | Asientos contables |
| `ledger_entries` | Líneas de asiento (débito/crédito) |
| `ledger_approvals` | Segunda firma para asientos de alto valor |
| `ledger_wallet_reconciliation_v` | Vista de conciliación (view) |
| `recharge_codes` | Códigos de recarga prepago |
| `payment_transactions` | Transacciones pasarela externa (aún no en prod) |
| `chats` | Chats (privados y grupos) |
| `chat_participants` | Participantes de cada chat |
| `messages` | Mensajes de chat |
| `message_reads` | Lecturas de mensajes |
| `message_deletions` | Borrados lógicos de mensajes |
| `contacts` | Libreta de contactos |
| `user_blocks` | Bloqueos entre usuarios |
| `user_preferences` | Preferencias de privacidad (last_seen, foto, estado) |
| `device_sessions` | Sesiones activas por dispositivo |
| `kyc_verifications` | Verificaciones KYC |
| `kyc-docs` (bucket) | Documentos KYC en Storage |
| `admin_users` | Administradores del sistema |
| `audit_logs` | Registro de auditoría |
| `call_sessions` | Sesiones de llamada VoIP/vídeo |
| `call_events` | Eventos de llamada |
| `expo_push_tokens` | Tokens push móvil |
| `push_subscriptions` | Suscripciones push web |
| `lia_conversations` | Historial de conversaciones con LIA (IA) |
| `live_streams` | Directos en vivo |
| `stories` | Estados / stories |
| `moments` | Momentos (publicaciones efímeras tipo post) |
| `moment_likes` | Me gusta en momentos |
| `moment_comments` | Comentarios en momentos |
| `spaces` | Canales y comunidades |
| `space_posts` | Publicaciones en espacios |
| `space_post_likes` | Me gusta en posts de espacios |
| `space_post_comments` | Comentarios en posts de espacios |
| `space_follows` | Seguimiento de espacios |
| `taxi_rides` | Viajes de taxi |
| `service_orders` | Pedidos de servicios |
| `service_bills` | Facturas de servicios públicos (SEGESA, SNGE, etc.) |
| `service_tariffs` | Tarifas de servicios |
| `service_products` | Catálogo de servicios |
| `cemac_transfers` | Transferencias zona CEMAC |
| `insurance_policies` | Pólizas de seguro |
| `insurance_claims` | Reclamaciones de seguro |
| `feedback` | Comentarios de usuarios |
| `chat_reports` | Reportes de chats/usuarios |
| `suspicious_activity_reports` | SAR (cumplimiento AML) |
| `data_export_requests` | Solicitudes de exportación de datos (GDPR) |
| `avatars` (bucket) | Imágenes de perfil en Storage |
| `chat-files` (bucket) | Archivos enviados en chats |
| `user_news_favorites` | Noticias favoritas |
| `avatars` | Tabla/bucket de avatares |

**Tablas del módulo de monetización (en `setup-monetizacion.sql`):**

| Tabla | Propósito |
|---|---|
| `monetizacion_empresas` | Empresas proveedoras registradas ante el operador |
| `monetizacion_empresa_ingresos` | Ingresos de cada empresa por mes |
| `monetizacion_taxistas` | Taxistas registrados |
| `monetizacion_taxista_viajes` | Viajes de taxi con comisión |
| `monetizacion_barcos` | Operadores de barcos |

**Tablas Djangue (en `djangue.sql`):**

| Tabla | Propósito |
|---|---|
| `djangue_groups` | Tandas/cajas de ahorro grupales |
| `djangue_wallets` | Monedero de cada tanda |
| `djangue_members` | Miembros con su turno |
| `djangue_contributions` | Cuotas de cada miembro por turno |
| `djangue_penalties` | Moras aplicadas |
| `djangue_notifications` | Notificaciones de la tanda |
| `djangue_payouts` | Pagos al beneficiario de turno |

**Tablas de escuelas (en `PEGAR_escuelas_1_tablas.sql`):**
`schools`, `school_enrollments`, `school_courses`, `school_documents`

---

## 10. Espacio Dulce / Stories / Funciones adicionales

### 10.1 Espacio Dulce

**Qué es:** Combinación de tres módulos de contenido efímero o social:
- **Stories** (`app/stories.tsx`, `GET/POST /api/stories`) — estados de 24h tipo WhatsApp
- **Moments** (`app/moments.tsx`, `GET/POST /api/moments`) — publicaciones tipo Instagram
- **Lives** (`GET /api/live/active`, `POST /api/live/start`) — directos en vivo con WebRTC

**Tablas:** `stories`, `moments`, `moment_likes`, `moment_comments`, `live_streams`, `spaces`, `space_posts`, `space_post_likes`, `space_post_comments`, `space_follows`

**Pantalla:** `app/stories.tsx` es la pantalla unificada con tabs para estados, canales (spaces) y momentos.

### 10.2 Otros módulos activos

| Módulo | Pantallas | Tablas/endpoints |
|---|---|---|
| **Djangue** | 15 pantallas (`djangue-*.tsx`) | 7 tablas propias, `/api/djangue/*` (19 rutas) |
| **Seguros** | `app/seguros-salud.tsx` | `insurance_policies`, `insurance_claims`, `/api/seguros/*` |
| **Educación** | `app/educacion/` (6 pantallas) | `schools`, `school_enrollments`, `/api/educacion/*` |
| **MiTaxi** | `app/mitaxi.tsx`, `app/taxi-driver.tsx` | `taxi_rides`, `/api/taxi/*` |
| **Supermercados** | modal en servicios | `/api/supermarkets/*` |
| **CEMAC Pay** | `app/cemac.tsx` | `cemac_transfers`, `/api/cemac/*` |
| **Servicios públicos** | modales en servicios | `service_bills`, `/api/servicios/segesa|snge|dgi/*` |
| **LIA (IA)** | `app/(tabs)/lia.tsx` | `lia_conversations`, `/api/lia/*` |
| **Noticias** | modal en servicios | `user_news_favorites`, `/api/news/*` |
| **Barcos** | `app/barcos.tsx` | `monetizacion_barcos`, `/api/barcos/*` |
| **Ocio/Apuestas** | `app/ocio.tsx`, `app/apuestas.tsx` | modales |
| **Legal** | `app/ajustes/legal.tsx` | `legal_acceptances`, `/api/legal/*` |
| **KYC** | `app/kyc/` (5 pasos) | `kyc_verifications`, bucket `kyc-docs` |
| **Llamadas** | `app/call/[callId].tsx` | `call_sessions`, VoIP push |

---

## 11. Versión web existente

### 11.1 Web en Expo Router

La app tiene soporte web configurado:
```json
// app.json
"web": { "bundler": "metro", "output": "single" }
```

Hay una build estática en `dist/` y `dist-web/`.

### 11.2 Stubs para web

En `src/stubs/` hay 15+ stubs que reemplazan módulos nativos en web:

```
expo-av, expo-camera, expo-clipboard, expo-haptics, expo-image-picker,
expo-local-authentication, expo-location, expo-notifications, expo-secure-store,
expo-sharing, expo-speech, expo-task-manager, react-native-maps,
react-native-qrcode-svg, react-native-vision-camera, react-native-webrtc
```

Y para algunas pantallas hay ficheros `.web.tsx` específicos (ej. `app/map.web.tsx`).

### 11.3 Despliegue en Vercel

El fichero `vercel.json` existe en el workspace root. La URL de producción web es `https://egchat-app.vercel.app`. El despliegue se dispara al hacer push a la rama `mobile` (via workflow GitHub Actions).

### 11.4 Panel admin web

Existe el directorio `dist/admin/` generado en la build, que sugiere un panel de administración accesible en `/admin` vía web. El API expone los endpoints de admin bajo `/auth/admin/*` y `/admin/*`.

---

## 12. Riesgos para EGChat Business

### 12.1 Conflictos potenciales al añadir tablas de empresa

| Riesgo | Descripción | Mitigación |
|---|---|---|
| **Colisión con `monetizacion_empresas`** | Esta tabla existe para empresas proveedoras del operador. EGChat Business necesita una tabla distinta para empresas clientes. | Crear `businesses` nueva, **nunca** reutilizar `monetizacion_empresas`. |
| **Colisión de roles en `users`** | No hay campo `role` en `users`. Agregar `business_owner`, `business_employee` sin romper la unicidad del teléfono. | Añadir columna `role text default 'user'` en `users` **con migración controlada** o crear tabla `user_roles`. |
| **`company_id` en `users`** | No existe. Empleados necesitan estar vinculados a una empresa. | Tabla separada `business_members(business_id, user_id, role, permissions)`. |
| **Código de billetera** | `ledger_wallet_account()` crea cuentas con `code = 'USR-CASH-{uuid}-{currency}'`. Una empresa necesitará su propio monedero con código diferente (`BIZ-CASH-{business_id}-XAF`). | Extender `ledger_wallet_account` para tipo `'business'` o crear función paralela. |
| **Chats de empresa** | El campo `group_type` en `chats` solo conoce `'djangue'`. Un chat de empresa necesita `group_type = 'business'`. | Agregar valor al CHECK constraint. |

### 12.2 Restricciones RLS

Las políticas RLS actuales en las tablas de producción son:
- `live_streams`: RLS activa — select por todos los autenticados, insert/update/delete solo el `host_id = auth.uid()`
- El API **no usa el cliente de Supabase con sesión de usuario** — usa `service_role` en el backend, por lo que las políticas RLS solo aplican cuando el cliente móvil consulta directamente via `src/supabase.ts`

**Riesgo:** Las pantallas de `useMonetizacion.ts` consultan Supabase directamente con la clave pública (`sb_publishable_...`). Si se añaden tablas de empresas accesibles directamente, **hay que diseñar RLS desde el inicio** para aislamiento por `business_id`.

**Recomendación:** para las tablas de EGChat Business, habilitar RLS con políticas del tipo:
```sql
-- Empleados ven solo su empresa
CREATE POLICY "biz_employee_select" ON business_data
  FOR SELECT TO authenticated
  USING (business_id IN (
    SELECT business_id FROM business_members WHERE user_id = auth.uid()
  ));
```

### 12.3 Módulos reutilizables para EGChat Business

| Módulo | Archivo | Qué se reutiliza |
|---|---|---|
| **KYC** | `src/services/kycService.ts`, `app/kyc/` | Flujo de verificación + bucket `kyc-docs` para documentos empresariales |
| **Billetera EGPay** | `walletAPI`, `ledger_*` | Monedero empresarial, pagos a empleados, cobros a clientes |
| **Chat** | `chatAPI`, `app/chat/[id].tsx` | Canal de comunicación empresa↔cliente ya existe |
| **Notificaciones push** | `src/notifications.ts`, `expo_push_tokens` | Alertas a empleados/propietario |
| **LIA** | `app/(tabs)/lia.tsx`, `/api/lia/*` | Asistente IA para el dashboard empresarial |
| **Mini Apps** | `src/miniapps/miniAppsStore.ts` | Punto de entrada "Empresas y Comercios" |
| **Menú hamburguesa** | `HeaderPanels.tsx → HamburgerMenu` | Acceso rápido a "Mi Empresa" |
| **Componentes monetizacion** | `src/components/monetizacion/` | `MetricCard`, `BarChart`, `RevenueTable`, `InformeModal` — listos para dashboards |
| **Perfil con banner** | `app/ajustes/perfil.tsx` | El BannerHeader con avatar superpuesto es el diseño de perfil de empresa |
| **QR** | `src/components/QRGenerator.tsx`, `src/utils/walletQr.ts` | QR de empresa para contacto/pago |
| **Directorio (espacios)** | `spaces`, `space_posts` | Canales de empresa ya pueden usarse como escaparate |

---

## Conclusiones y recomendaciones de arquitectura

### Lo que existe y funciona

1. **Autenticación robusta** con teléfono, PIN, KYC y sesiones multi-dispositivo.
2. **EGPay completo** con libro mayor de doble entrada, límites, transferencias pendientes, retención de fondos.
3. **Chat maduro** con mensajes ricos, llamadas VoIP, grupos, Djangue.
4. **KYC funcional** con 5 pasos, documentos cifrados, revisión por admin.
5. **Admin separado** con tabla `admin_users` y token `type: 'admin'`.
6. **Módulo de monetizacion** con componentes de dashboard (gráficos, tablas, métricas).
7. **Sistema de mini-apps** extensible con catálogo en código.
8. **Pantalla `business-profile.tsx`** ya existe como esqueleto para catálogo empresarial.
9. **Rol `school_admin`** en `SessionManager` sugiere que ya se previó roles especiales de usuario.
10. **Educación** usa `role === 'school_admin'` para redirigir a un panel diferente — patrón listo para `business_admin`.

### Lo que hay que construir

1. **Tabla `businesses`** (registro y estado de empresa): nombre, categoría, estado (`draft|pending|reviewing|approved|rejected|suspended|inactive`), plan, `owner_user_id`, documentos, geolocalización.
2. **Tabla `business_members`**: `business_id`, `user_id`, `role` (`owner|manager|employee`), permisos granulares.
3. **Tabla `business_plans`**: planes configurables sin hardcodear precios.
4. **Tabla `business_categories`**: categorías administrables.
5. **Columna `role` en `users`** o tabla `user_roles` para distinguir usuario regular / propietario de empresa / empleado.
6. **Endpoints `/api/business/*`**: registro, aprobación, membresía, productos, sucursales.
7. **Pantalla directorio** ("Empresas y Comercios") como mini-app nativa.
8. **Dashboard privado** (`app/business/dashboard/`) con navegación condicionada por plan y permisos.
9. **Flujo de solicitud** (registro → revisión → aprobación) en el panel admin.
10. **RLS en todas las tablas de Business** con aislamiento por `business_id`.

### Recomendaciones críticas

1. **No tocar `monetizacion_empresas`**: es interna del operador. Crear esquema `business_*` separado.
2. **Migración segura para `users`**: cualquier ADD COLUMN es reversible. Nunca cambiar tipos ni eliminar columnas con datos.
3. **Verificar `WALLET_MODE` en Render** antes de habilitar transacciones empresariales — `payment_transactions` no existe en producción con modo sandbox.
4. **El panel admin web** debe estar protegido por `requireAdmin`. No exponer rutas de gestión de empresas con autenticación solo de usuario.
5. **Respetar el índice único de teléfono** (`uix_users_phone_key`): un empleado de empresa es también un usuario EGChat con su propio teléfono.
6. **El patrón Djangue** (chat de grupo vinculado a entidad) es el modelo a seguir para los chats de empresa: `group_type = 'business'` y `ensure-chat` para crearlo.

---

*Content was rephrased for compliance with licensing restrictions. Sources: análisis directo del código fuente del repositorio en `/Users/raymonreddintone/Desktop/EGCHAT_NATIVA/`.*
