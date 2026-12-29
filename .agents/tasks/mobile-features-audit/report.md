# Auditoría de funcionalidades de la app móvil EGChat (para replicar en la web)

Fuente medida: `/Users/raymonreddintone/egchat-mobile-work/egchat-mobile` (worktree `mobile`, el árbol del que salen los builds de TestFlight). Todo lo citado abajo se leyó directamente en código; no hay afirmaciones por inferencia. Los archivos `*.bak` junto a las pantallas de tabs son copias viejas y no forman parte de las rutas registradas.

## Resumen ejecutivo (respuestas a las 10 preguntas)

1. **Rutas/pantallas**: 4 tabs visibles (Mensajería, Monedero/Cartera, Servicios, Ajustes) + 2 tabs ocultas (`index` home y `lia`), y ~85 pantallas modales/de stack repartidas en auth, KYC, Djangue (15 pantallas), Educación (7), Business (18), Monetización (7), momentos/stories/canales, llamadas, contactos, búsqueda global, mini-apps y ajustes (20 sub-pantallas). Inventario completo abajo.
2. **Servicios** (`app/(tabs)/servicios.tsx`, `SERVICE_SECTIONS_BASE`): 5 secciones con 32 servicios-grid — Básicos (3), Financieros (6), Públicos (6), Diarios (12), Herramientas (5). Cada servicio tiene `id`, `svgIcon`, `labelKey` y color; al tocar abre modal bottom-sheet o navega a ruta propia.
3. **Ajustes** (`app/(tabs)/ajustes.tsx`, `getSections()`): 4 secciones (Cuenta, General, Funciones, Ayuda) con 18 filas navegables + hero de perfil, buscador de ajustes, toggles de botones flotantes (Home/LIA), cambio de cuenta (`AccountSwitcher`), cerrar sesión y versión «v2.5.5».
4. **Mini-apps**: 10 en el catálogo `MINI_APPS` (`src/miniapps/miniAppsStore.ts`) agrupadas en 8 categorías; la mayoría enruta a pantalla nativa propia (`NATIVE_MINI_APP_ROUTES`) y el resto abre `/mini-app-player` con WebView. Las URLs remotas apuntan a `egchat-v2.vercel.app/...`.
5. **Cartera/Monedero**: tarjeta de saldo con revelado animado, 4 acciones rápidas (Recibir QR, Pagar QR, Recargar, Retirar), cuentas bancarias declarativas, tarjetas (`CardsScreen`), transferencias pendientes aceptar/cancelar, historial completo, código de recarga, KYC con pantalla de bloqueo, PIN de pagos y 7 pasarelas de recarga.
6. **LIA-25**: chat de texto con historial, voz (dictado por transcripción + TTS con `expo-speech`), adjuntos (imagen, vídeo, documento, ubicación, contacto) vía `/api/lia/attach`, acciones de navegación/money (`LIA_NAV`, `transfer` en la respuesta), avatar infantil (`LiaAvatar`) y botón flotante global.
7. **Chats/Mensajería**: lista con filtros (Todos/Favoritos/Grupos/Archivados con subtabs Grupos normal/Djangue), favoritos de contactos y grupos, búsqueda local + búsqueda global, FAB nuevo chat privado/grupal, estados (stories), moments, llamadas 1:1 WebRTC con CallKit/PushKit, historial de llamadas, broadcast, contactos, QR.
8. **Secciones «que faltan» en la web**: Djangue completo, MiTaxi (+ modo conductor), CEMAC Pay, Educación/matriculas, Noticias RSS, ID Digital, Espacio Dulce (`channels.tsx` sobre `/api/spaces` + datos `espacioDulce.ts`), Apuestas, Ocio, Barcos, Supermercados, Servicios diarios, Seguros/Salud, Bancos, Business (18 pantallas incluida tienda pública y admin panel), Monetización (7 pantallas), KYC (6 pasos), Centro Legal, dispositivos conectados, respaldo en la nube cifrado, QR login web (ya existe el par móvil/web).
9. **Tema**: sistema completo en `src/theme/` (no existe `src/theme.ts` como archivo: es el directorio `src/theme` con `index.ts` que re-exporta). Gradiente de marca `#00C8A0 → #00B4E6` en header/nav, verde WhatsApp `#07C160`, burbujas `#95EC69`/blanco, fondos `#F7F8FA/#FFFFFF`, dark mode GitHub-style `#0d1117/#161b22`. Tokens de tipografía, spacing y radios incluidos abajo.
10. **APIs**: `src/api.ts` (1.544 líneas) expone 17 grupos — `authAPI, chatAPI, walletAPI, contactsAPI, blockAPI, reportAPI, callAPI, liaAPI, userAPI, storiesAPI, cemacAPI, escuelaAPI, serviciosAPI, superAPI, saludAPI, segurosAPI, taxiAPI, kycAPI, legalAPI` — todos contra `EXPO_PUBLIC_API_URL` (con fallback a producción). Detalle por sección abajo.

---

## 1. Inventario completo de rutas (`app/`)

### Tabs (`app/(tabs)/_layout.tsx`)
Tab bar con gradiente `#00C8A0 → #00B4E6`, iconos SVG propios, haptics en cada tap. Pantallas registradas:
- `mensajeria` (título «Mensajes»)
- `monedero` («Cartera», `lazy: false`)
- `servicios` («Servicios», `lazy: false`)
- `ajustes` («Ajustes», `lazy: false`)
- `index` (home, `href: null` — oculto)
- `lia` (`href: null` — oculto; se llega por el botón flotante)

### Auth (`app/(auth)/`)
`login.tsx` (selector de 28 países + candado de dígitos), `register.tsx`, `forgot-password.tsx`.

### Raíz / utilitarias
`welcome.tsx` (splash animado), `index.tsx`, `add.tsx` (deep-link de contacto → redirect a `/contacts`), `share-picker.tsx` (share sheet del sistema: elegir chat destino), `_qr-scanner.tsx` (QR de contacto, pago con PIN, y login web), `_qr-login.tsx` (confirmación de sesión web `egchat://qr-login/SESSION_ID` vía `qrSessionService.confirmQRLogin`).

### Mensajería y social
- `chat/[id].tsx` — pantalla de conversación (detalle en §7).
- `new-chat.tsx`, `contacts.tsx`, `global-search.tsx`, `broadcast.tsx` (lista de difusión), `channels.tsx` (Espacio Dulce, lee `/api/spaces`), `moments.tsx` (feed social con likes/comentarios), `stories.tsx` (estados, carrusel + visor inmersivo).
- `call/[callId].tsx`, `group-call.tsx`, `call-history.tsx` (fuente: RPC `get_call_history`).

### Djangue (15 pantallas)
`djangue.tsx` (lista), `djangue-home.tsx`, `djangue-list.tsx` (tabs Administro/Participo), `djangue-detail.tsx`, `djangue-create.tsx`, `djangue-admin-create.tsx`, `djangue-admin-settings.tsx`, `djangue-admin-stats.tsx`, `djangue-secretary.tsx`, `djangue-member.tsx`, `djangue-pay.tsx` (paga cuota del turno: descuenta monedero personal y acredita al monedero del grupo), `djangue-accept.tsx`, `djangue-add-member.tsx`, `djangue-cycle-decision.tsx`, `djangue-chat-info.tsx`, y `mi-djangue.tsx` (pantalla integrada con navegación por tabs, ruta del mini-app).

### Servicios / mini-apps
`servicios.tsx` (tab), `mini-apps.tsx`, `mini-app-player.tsx`, `mitaxi.tsx`, `taxi-driver.tsx`, `taxi-driver-register.tsx`, `cemac.tsx`, `supermercados.tsx`, `servicios-diarios.tsx`, `seguros-salud.tsx`, `bancos.tsx`, `apuestas.tsx`, `ocio.tsx`, `barcos.tsx`, `map.tsx` (+`map.web.tsx`).

### Educación (`app/educacion/`)
`index.tsx` (entrada con frases rotativas), `centros.tsx`, `centro/[id].tsx`, `registro.tsx`, `verificar-centro.tsx`, `soporte.tsx`; más `app/servicios/escuela/[id]/{alumno,confirmacion,cursos,documentos,resumen}.tsx` (flujo de matrícula escolar).

### KYC
Legacy: `kyc-step-1/2/3.tsx`, `kyc-wallet-prompt.tsx`; actual: `kyc/index.tsx`, `kyc/step-1..5.tsx`, `kyc/processing.tsx`, `kyc/result.tsx` (step-5 = declaración y consentimiento).

### Business (`app/business/`, 18 pantallas)
`index`, `register`, `dashboard`, `dashboard-typed`, `web-dashboard` (panel completo para navegador con login propio, sidebar y KPIs — ya existe una versión orientada a web), `catalog`, `branches`, `branch-detail`, `employees`, `orders`, `operations`, `payment`, `plans`, `qr`, `settings`, `status`, `directory`, `company` (tienda pública tipo marketplace con pago EGPay), `admin-panel` (solo `admin_users`).

### Monetización (`app/monetizacion/`, 7 pantallas)
`index`, `taxis`, `barcos`, `empresas`, `monedero`, `perfil-financiero`, `perfil-negocio`.

### Ajustes (`app/ajustes/`, 20 pantallas)
`perfil`, `seguridad`, `security` (límites diarios de transacciones), `privacidad`, `notificaciones`, `interfaz`, `idioma`, `permisos-amigos`, `almacenamiento`, `sonidos`, `chat`, `llamadas`, `historial-chat`, `otras-funciones`, `actividad`, `comentarios`, `acerca`, `dispositivos` (estilo WhatsApp Web: sesiones activas y cierre remoto), `cloud-backup` (respaldo cifrado estilo WhatsApp), `legal` (Centro Legal: WebView con índice, idiomas y aceptación).

### Otros
`historial-completo.tsx` (historial completo del monedero), `business-profile.tsx`, `global-search.tsx`, `map.tsx`, `apuestas.tsx`.

## 2. Servicios — lista exacta (`app/(tabs)/servicios.tsx`, `SERVICE_SECTIONS_BASE`)

| Sección | Servicio id | Icono (`svgIcon`) | Color |
|---|---|---|---|
| Básicos | `recarga` | recharge | `#07C160` |
| Básicos | `internet` | world | `#1485EE` |
| Básicos | `tv` (canales) | services | `#8B5CF6` |
| Financieros | `bancos` | banking | `#1485EE` |
| Financieros | `seguros` | seguros | `#2E9E6B` |
| Financieros | `facturas` | factura | `#C47D2A` |
| Financieros | `inversion` | invest | `#6B5BD6` |
| Financieros | `tarjetas` | tarjeta | `#C0392B` |
| Financieros | `historial` | historial | `#5A7090` |
| Públicos | `electricidad` | electricidad | `#C47D2A` |
| Públicos | `agua` | rain | `#1485EE` |
| Públicos | `salud` | salud | `#C0392B` |
| Públicos | `educacion` | edu | `#6B5BD6` |
| Públicos | `correos` | mensajes | `#C47D2A` |
| Públicos | `impuestos` | gobierno | `#C0392B` |
| Diarios | `mitaxi` | taxi | `#F59E0B` |
| Diarios | `supermercado` | comercio | `#2E9E6B` |
| Diarios | `comida` | money | `#C0392B` |
| Diarios | `restaurantes` | restaurante | `#C47D2A` |
| Diarios | `hotel` | hotel | `#1485EE` |
| Diarios | `vuelos` | vuelos | `#6B5BD6` |
| Diarios | `barcos` | barco | `#0EA5E9` |
| Diarios | `gasolineras` | gasolinera | `#C47D2A` |
| Diarios | `tienda` | tienda | `#2E9E6B` |
| Diarios | `lavanderia` | lavanderia | `#1485EE` |
| Diarios | `belleza` | belleza | `#C0392B` |
| Diarios | `noticias` | noticias | `#6B5BD6` |
| Herramientas | `id_digital` | id-card | `#6B5BD6` |
| Herramientas | `lia` (usa `LiaAvatar` en vez de icono) | ai | `#1485EE` |
| Herramientas | `actividad` | historial | `#0E7FA8` |
| Herramientas | `emergencias` | emergencia | `#C0392B` |
| Herramientas | `ajustes` | ajustes | `#5A7090` |

Comportamiento de apertura (`openService`):
- **Modales inline** (27): electricidad, agua, recarga, internet, tv, bancos, seguros, facturas, inversión, tarjetas, salud, impuestos, correos, supermercado, comida, restaurantes, hotel, gasolineras, vuelos, tienda, lavandería, belleza, noticias, id_digital, emergencias — todos componentes de `src/components/services/` (`ElectricidadModal`…`BellezaModal`) más `NoticiasModal`, `IdDigitalModal`, `EmergenciasModal` definidos en la propia pantalla.
- **Rutas** (`ROUTE_SERVICES`): `mitaxi|taxi → /mitaxi`, `cemac → /cemac`, `ocio → /ocio`, `apuestas → /apuestas`, `lia → /(tabs)/lia`, `barcos → /barcos`, `ajustes → /(tabs)/ajustes`, `historial → /historial-completo`, `actividad → /ajustes/actividad`, `educacion → /educacion`.
- Cada id marcado en `MONEY_SERVICE_IDS` (`src/config/walletConfig.ts`) pasa por `guardMoneyOperation()` (hoy pass-through: `MONEY_OPERATIONS_ENABLED = true`, `MONEY_TRANSACTIONS_ENABLED = false`).
- `EmergenciasModal`: héroe 112 (Guardia Civil) + 7 números de Guinea Ecuatorial con `tel:` links. `NoticiasModal`: 5 fuentes con enlaces externos. `IdDigitalModal`: tarjetas de verificación + acciones ver perfil / escanear QR.
- La pantalla acepta `?service=<id>` (deep-link desde home y mini-apps).

## 3. Ajustes — estructura exacta (`app/(tabs)/ajustes.tsx`)

Filas completas (`getAllRows`): perfil, seguridad de la cuenta, mi información (privacidad), notificaciones, interfaz y pantalla, permisos de amigos, almacenamiento, sonidos, chat, llamadas, historial de chats, otras funciones, registro de actividad, comentarios, acerca de EGChat (`v2.5.5`).

Secciones (`getSections`):
- **Cuenta**: Seguridad de la cuenta (`/ajustes/seguridad`), Mi información (`/ajustes/privacidad`), Actualizar KYC (`/kyc/step-2`), Dispositivos conectados (`/ajustes/dispositivos`).
- **General**: Idioma (`/ajustes/idioma`), Notificaciones, Interfaz y pantalla, Permisos de amigos, Almacenamiento (muestra KB usados de AsyncStorage), Sonidos. **Extra**: dos toggles flotantes — botón Home y botón LIA (`floatingUI` service).
- **Funciones**: Chat (`/ajustes/chat`), Llamadas (`/ajustes/llamadas`), Historial (`/call-history`), Historial de chats (`/ajustes/historial-chat`), Otras funciones.
- **Ayuda**: Registro de actividad (`/ajustes/actividad`), Comentarios (`/ajustes/comentarios`), Acerca de EGChat.

Además: hero de perfil (avatar con gradiente `#07c160 → #00b4e6`, iniciales), banner si el nombre es genérico («Usuario …»), botón «Cambiar de cuenta» (`AccountSwitcher` con añadir cuenta multi-session), buscador que filtra `ALL_ROWS`, botón rojo de cerrar sesión, header compartido `EGChatHeader` con clima/notificaciones/menú hamburguesa.

Contenido destacado de sub-pantallas: `seguridad.tsx` (221 líneas), `security.tsx` (483 líneas — límites diarios de transacciones), `privacidad.tsx` (sincroniza config con backend), `dispositivos.tsx` (estilo WhatsApp Web, cierre de sesiones remotas), `cloud-backup.tsx` (respaldo cifrado), `legal.tsx` (Centro Legal, WebView ES/FR/EN/ZH), `acerca.tsx` (filas legales + versión/build/canal OTA).

## 4. Mini-apps (`src/miniapps/miniAppsStore.ts`)

Catálogo `MINI_APPS` (10): `djangue` (Mi Djangue, nativo), `mitaxi` (MiTaxi GQ), `cemac` (CEMAC Pay), `supermercado`, `servicios_gov` (Servicios Gov, developer «Gobierno GQ»), `seguros` (Seguros GQ), `apuestas` (Apuestas GQ), `ocio` (Ocio & Eventos), `barcos` (Mi Barco), `business` (EGChat Business). Cada una con icono, `accentColor`, categoría, permisos (`location/payment/share/qr/camera/contacts/storage`), `verified`, installs.

Categorías `CATEGORIES` (8): Transporte, Compras, Finanzas, Servicios, Ocio, Gobierno, Utilidades, Empresas.

`app/mini-apps.tsx`: header con gradiente de marca + buscador + chips de categoría, mosaico 4 columnas con punto «verificado», recientes y favoritos persistidos en AsyncStorage; catálogo dinámico opcional desde `GET /api/mini-apps` (`fetchRemoteApps`). `NATIVE_MINI_APP_ROUTES` enruta las nativas; el resto abre `mini-app-player.tsx` (WebView + consentimiento de permisos con `PERMISSION_LABELS`).

## 5. Cartera / Monedero (`app/(tabs)/monedero.tsx`, 2.541 líneas)

- **Tarjeta de saldo** con gradiente `#1A3A6B/#0E5F8A/#0A7A8A`, animación de revelado/ocultado del importe.
- **4 acciones rápidas** sobre la tarjeta: Recibir (QR generado con `buildReceiveQr`), Pagar (QR `buildPayQr` + escáner), Recargar (`RecargaModal`), Retirar (`RetiroModal`).
- **RecargaModal**: 7 métodos — Tarjeta internacional (Stripe-like), Orange Money, MTN Mobile Money, Desde banco, Transferencia EGChat, Código de recarga, Efectivo en agente; importe mínimo 1.000; flujo de confirmación y éxito; pasarelas formalizadas en `src/services/paymentGateway.ts` (`GATEWAY_INFO`: stripe, orange_money, mtn_mobile, bank_transfer, cash_agent, recharge_code, egchat_transfer, con comisiones y tiempos).
- **RetiroModal**: retiro con método, destino y PIN (`walletAPI.withdraw`).
- **Transferencias pendientes**: lista entrantes/salientes con expiración, botones Aceptar/Rechazar y Cancelar (`walletAPI.transferPending/acceptTransfer/cancelTransfer`).
- **Mis Cuentas**: cuentas bancarias declarativas (solo informativas, texto explícito en pantalla), alta en `AddBankModal`, persistidas con `src/utils/bankAccounts.ts` (`DEFAULT_BANK_ACCOUNTS`).
- **Mis Tarjetas**: modal con `CardsScreen` (`src/components/services/CardsScreen.tsx`).
- **Historial**: fila que navega a `/historial-completo`.
- **KYC**: pantalla de bloqueo completa por estado (none/pending/rejected/suspended) con hero, funciones bloqueadas, apartado «por qué verificarse» (BANGE, BEAC/COBAC, Reglamento COBAC R-2023/01, Ley N°2/2008) y CTA al flujo `/kyc`; controlado por `WALLET_KYC_REQUIRED` de `src/config/walletConfig.ts`.
- **PIN de pagos**: `usePaymentPin`/`verifyPaymentPin` (`src/context/PaymentPinContext.tsx`) envuelve depósitos, retiros y códigos; límites por transacción con `src/services/limits.ts`.
- **Códigos QR**: `src/utils/walletQr.ts` construye QRs de recibir/pagar; el escáner (`_qr-scanner.tsx`) distingue QR de contacto, de pago (con PIN) y de login web.
- **Money-guard**: cada acción pasa por `guardMoneyOperation()`; los chats de grupo Djangue (prefijo «💰») también se bloquean si las operaciones de dinero están apagadas (`mensajeria.tsx:654`).

## 6. LIA-25 (`app/(tabs)/lia.tsx`, 1.351 líneas + `src/api.ts` liaAPI)

- **Chat** con historial persistente (`/api/lia/history`), burbujas, acciones ejecutables: la respuesta del servidor trae `action`, `nav` (navegación con `LIA_NAV`: cartera, enviar, recargar, retirar, tarjetas, taxi, salud, supermercados, noticias, bancos, seguros…) y `transfer` (destinatario, teléfono, importe, concepto) que dispara un flujo de transferencia con PIN.
- **Voz**: dictado con `expo-av` → `/api/lia/transcribe`; TTS con `expo-speech` y selección de voz por idioma con retry (identidad de niña, ver memoria del proyecto).
- **Adjuntos** (`AttachPanel`): foto, vídeo, documento, archivo, ubicación, contacto → `/api/lia/attach` (imagen/documento/vídeo).
- **Estado** del motor/modelo vía `/api/lia/status`; avatar infantil 3D (`LiaAvatar` con data URI embebida).
- **Acceso global**: `FloatingLiaButton` montado en `app/_layout.tsx`, con toggle en Ajustes.

## 7. Mensajería y chats

**Lista (`app/(tabs)/mensajeria.tsx`)**: filtros Todos/Favoritos/Grupos/Archivados; subtabs de Grupos (Mis grupos normales / Djangue) y de Archivados (individual/grupo); favoritos de contactos y de grupos (long-press); búsqueda local + botón de búsqueda global (`/global-search`); indicadores de último mensaje por tipo (imagen, vídeo, audio, archivo, ubicación, contacto, llamada saliente/perdida, videollamada); badges de grupo (G) y djangue (XAF); archivar/desarchivar y borrar chat; FAB con «Chat privado» (`/new-chat`) y «Grupo» (`CreateGroupModal` de `src/components/chat/`); estado de typing; aviso de llamadas perdidas.

**Chat (`app/chat/[id].tsx`)**: adjuntos (`ChatAttachPanel`), selector de contacto (`ChatContactPickerModal`), panel de emojis, panel de stickers, respuestas (reply), reenvío simple y múltiple, edición de mensajes (`EditMessageBar` + `editMessage`), mensajes efímeros (`EphemeralSettingsModal`), mensajes fijados (`pinnedMessages`), reacciones con detalle (`ReactionDetailModal`, `messageReactions`), respuestas rápidas (`QuickReplyPanel`), mensajes programados (`ScheduledMessageModal` + `processScheduledMessages`), fondo de pantalla por chat (`ChatWallpaperModal`/`ChatWallpaperBackground`, sincronizado con el backend `/api/chats/:id/wallpaper`), ubicación en vivo (`liveLocation`), transferencia de dinero desde el chat (`QuickTransferModal`/`WalletModals`), confirmaciones de lectura, scroll a primer no leído, caché offline (`useOffline`).

**Llamadas**: `src/call/CallManager.ts` (WebRTC, señalización SSE/polling, claim atómico, ICE-failed reporting), `call/[callId].tsx`, `group-call.tsx`, `call-history.tsx` (filtros Todas/Perdidas/Salientes/Entrantes, RPC `get_call_history`), tokens TURN/STUN (`/api/turn-token`), CallKit/PushKit nativos (`src/native/`).

**Social**: `stories.tsx` (estados con media, música, reacciones, respuestas, vistas — `storiesAPI` con fallback local), `moments.tsx` (feed con likes/comentarios), `channels.tsx` (Espacio Dulce leyendo `/api/spaces`), `broadcast.tsx` (difusión a múltiples chats).

**Contactos**: `contacts.tsx` con búsqueda, favoritos, alta por teléfono, separadores alfabéticos, estado online, acciones rápidas, QR de contacto (`contactQr`), importación/sync (`contactSync`), bloqueos (`blockAPI`) y reportes (`reportAPI`).

## 8. Otras secciones que la web debe cubrir

- **Djangue**: toda la suite de 15 pantallas (roles admin/secretario/miembro, ciclo por turnos, pago de cuota desde el monedero, chat del grupo con `ensure-chat`).
- **MiTaxi**: solicitud de viaje (moto/basic/premium/tow/moving/package), conductores cercanos en vivo, modo conductor con heartbeat GPS y subida de medios del vehículo, alta de conductor, valoración, cancelación con reembolso, historial.
- **CEMAC Pay**: tarifas y transferencias regionales con comisión y `external_id` idempotente (`cemacAPI` + formulario real en `cemac.tsx`).
- **Educación**: alta/verificación de centros, noticias de centro, y matrícula escolar completa (alumno, cursos, documentos, confirmación, pago con PIN).
- **Noticias**: fuentes fijas en el modal + feed vivo RSS (`src/services/newsRss.ts` + `src/data/homeNews.ts`).
- **ID Digital**: modal de identidad verificada + perfil.
- **Espacio Dulce**: `channels.tsx` + datos `src/data/espacioDulce.ts` (5 espacios: Gobierno GE, Música GQ, Mercado Malabo, Deportes GQ, Tecnología GE, con posts, seguidores y seguir/dejar de seguir).
- **Apuestas / Ocio / Barcos / Supermercados / Restaurantes / Vuelos / Gasolineras / Lavandería / Belleza / Tienda / Comida / Hotel**: pantallas y datos en `src/data/{apuestasData,cemacData,serviciosBasicos,serviciosDiarios,serviciosPublicos}.ts`.
- **Business** y **Monetización**: 25 pantallas en total, incluida la tienda pública con pago EGPay y el panel admin.
- **KYC**: 6 pasos con cifrado de fotos (`kycEncryption`) y subida a Storage.
- **Centro Legal** y aceptaciones (`legalAPI`).
- **Home (`app/(tabs)/index.tsx`)**: dashboard con saldo, ID Digital, noticias (modal `HomeNoticiasModal`, `HomeIdDigitalModal`), grid `HOME_APPS` (Estados, Juegos/Apuestas, Cemac, MiTaxi, Mini-Apps), FAB «+» (escanear QR / elegir contacto / mi cartera), botón LIA flotante.

## 9. Tema y colores (`src/theme/`)

`src/theme.ts` no existe como archivo único; el punto de entrada es `src/theme/index.ts`, que re-exporta `Colors`, `Typography`, `Spacing`, `BorderRadius`, `Shadow`, `ThemeProvider/useThemeContext` y `DarkColors`.

**Light (`src/theme/colors.ts`)** — fondos `bgPrimary #F7F8FA`, `bgSecondary #FFFFFF`, `bgTertiary/bgInput #F0F2F5`; texto `#111827 / #6B7280 / #9CA3AF`, link `#2563EB`; acento `accent #07C160` (+`accentLight #E8F8EE`, `accentDark #059669`); marca `brand #00C8A0`, `brandBlue #00B4E6`, `brandDark #0088CC`, gradiente `#00C8A0 → #00B4E6`; bordes `#E5E7EB/#F3F4F6`; burbujas `bubbleOwn #95EC69`, `bubbleOther #FFFFFF`; estados error `#EF4444` (bg `#FEF2F2`), success `#22C55E`, warning `#F59E0B`, info `#00B4E6`; categorías purple `#A855F7`, orange `#F59E0B`, red `#EF4444`, green `#00C8A0`; neón `#00E5FF/#1E90FF`; overlay `rgba(0,0,0,0.4)`.

**Dark (`src/theme/darkMode.ts`)** — GitHub-style: `#0d1117/#161b22/#21262d`; texto `#e6edf3/#8b949e/#6e7681`; link `#58a6ff`; acento y marca se mantienen (gradiente igual); burbujas `#1a4731/#161b22`; error `#f85149`, success `#3fb950`, warning `#d29922`, info `#58a6ff`; overlay `rgba(0,0,0,0.6)`. Modo persistido en SecureStore (`egchat_theme_mode`, valores light/dark/system).

**Tipografía (`src/theme/typography.ts`)**: fuente del sistema (SF Pro/Roboto); tamaños xs 11 … 2xl 20; pesos 400–800; estilos semánticos `chatName, subtitle, timestamp, iconLabel, sectionTitle, messageText, headerTitle, chatHeaderName, onlineStatus, fieldLabel, fieldValue, actionButton, badge, navLabel`.

**Spacing (`src/theme/spacing.ts`)**: escala xs 4 → 4xl 40 más tokens por componente (`screenPadding 20`, `cardPadding 16`, paddings de lista/input/botón/burbuja). **BorderRadius**: sm 8, md 12, lg 16, xl 20, 2xl 24, 3xl 32, full 999; radios de burbuja propios (18/18/18/4 vs 18/18/4/18), avatar y sheet 20.

Colores locales por pantalla que la web debe respetar si quiere paridad visual: cartera con azules propios (`#1A3A6B/#0E5F8A/#0A7A8A`, acción green `#00c8a0`), servicios con el mapa de colores por servicio (tabla del §2), mini-apps con `accentColor` por app, business con headers ámbar/púrpura/azul/naranja por subpantalla.

## 10. APIs por sección (`src/api.ts`)

Base: `EXPO_PUBLIC_API_URL` (`src/api.ts:15`), con `apiFetch` autenticado con Bearer, handler 401 y keep-alive `/health` cada 25 s para Render.

| Grupo | Endpoints principales | Secciones que lo usan |
|---|---|---|
| `authAPI` | login, register, logout, me, profile, send-verification, verify-code, reset-password, verify-pin, setup-pin, has-pin, check-phone | Auth, ajustes, PIN de pagos |
| `chatAPI` | chats, messages (paginado), send, private/group create, read, mute, search users, delete message/for-me, deleteChat, typing, upload | Mensajería, chat, djangue-chat |
| `walletAPI` | balance, transactions, deposit, withdraw, transfer (directa y pendiente), accept/cancel transfer, pending-transfers, recharge-code | Monedero, QR pago, transferencias desde chat |
| `contactsAPI` | list, sync, favorites, add/remove (por fila o user_id) | Contactos, mensajería |
| `blockAPI` / `reportAPI` | block/unblock/list; report chat/user | Privacidad, chat |
| `callAPI` | offer/answer/get/end(?reason), reject, cancel, connected, incoming, ice, turn-token, voip push, claim | Llamadas |
| `liaAPI` | chat, history, status, transcribe (multipart), attach (multipart) | LIA |
| `userAPI` | get/put `/api/user/profile` | Perfil |
| `storiesAPI` | getAll, create, delete, view, reply, react (con espejo local AsyncStorage) | Estados |
| `cemacAPI` | rates, transfers (GET/POST con PIN) | CEMAC Pay |
| `escuelaAPI` | schools/:id/courses, enrollments (crear, listar, detalle, documentos, pay con PIN), photo/upload document, escuelas registro/listado/noticias | Educación y matrícula |
| `serviciosAPI` | segesa/snge/dgi consultar+pagar por `factura_id`, facturas por estado, tarifas, solicitud/solicitudes, correos enviar | Electricidad, agua, impuestos, correos, facturas |
| `superAPI` | supermarkets, products, orders (create con PIN, list, detail) | Supermercado |
| `saludAPI` | hospitales, farmacias, citas, medicamentos, pedido de meds con PIN | Salud |
| `segurosAPI` | companias, productos, solicitar con PIN, polizas, siniestros | Seguros |
| `taxiAPI` | request (con PIN), nearby, driver heartbeat/offline/current, media upload/remove, driver-status, cancel, status, rate, rides, register | MiTaxi y modo conductor |
| `kycAPI` | status, draft (get/save), submit, resubmit, upload documentos | KYC |
| `legalAPI` | requirements, acceptance | Centro Legal |
| (otros) | `GET /api/mini-apps` (catálogo dinámico), `GET /api/spaces` (Espacio Dulce), RPC `get_call_history`, `/api/stories*`, `/api/chats/:id/wallpaper` | Mini-apps, canales, llamadas, ajustes de chat |

Servicios de apoyo con estado local relevante para la web: `sessionManager` (caché de sesión), `multiAccount` + `AccountSwitcher`, `qrSession` (login QR web), `paymentGateway`, `limits`, `walletPin`, `ephemeralMessages`, `editMessage`, `pinnedMessages`, `messageReactions`, `scheduledMessages`, `quickReplies`, `stickers`, `chatTones`, `chatLabels`, `chatWallpaper`, `chatArchive`, `incognitoMode`, `screenSecurity`, `doNotDisturb`, `autoDownload`, `cloudBackup`/`e2e` (respaldo cifrado del historial), `liveLocation`, `translator`, `contactSync`, `deviceSessions`, `settingsPrefs`.

---

## Conclusiones y recomendaciones para la versión web

1. **La paridad factible es casi total en contenido**: servicios, mini-apps, ajustes, cartera (excepto pasarelas USSD/tarjeta que hoy son mock), djangue, CEMAC, educación, KYC, business, monetización, LIA-texto, chats, stories/moments/canales — todo consume el mismo backend REST (`src/api.ts`) que la web puede llamar tal cual; el login QR móvil↔web ya existe (`_qr-login.tsx` + `qrSession`).
2. **Bloqueos nativos que la web debe degradar, no omitir**: TTS/STT de LIA (en web usar Web Speech API contra los mismos endpoints `transcribe/attach`), llamadas (WebRTC funciona en navegador; CallKit/PushKit no existe — sustituir por notificaciones web/pestaña activa), biometría (`src/biometrics.ts`), share extension (`share-picker`), widgets/live activities (`src/native/HomeWidget`, `LiveActivity`), PushKit/VoIP push, cámara QR (usar `getUserMedia`), ubicación en vivo (Geolocation API), haptics.
3. **Idiomas**: la app móvil maneja ES/FR/EN/PT (`src/translations.ts`); el Centro Legal añade 中文（简体） dentro de `src/legal/`. La web debe cubrir los mismos cuatro idiomas de UI y el selector persistido.
4. **Tema**: replicar el design system completo (`src/theme/*`) incluido dark mode y los gradientes de marca; los tokens de spacing/radios/typography ya están documentados como «idénticos al design system web», así que la web debería consumir esa misma tabla de valores para no divergir.
5. **Orden sugerido de replicado**: (a) shell con tabs + header compartido (clima/notificaciones/menú), (b) mensajería + chat + contactos, (c) cartera con KYC y PIN, (d) servicios con sus 32 entradas y modales, (e) mini-apps + secciones dedicadas (djangue/mitaxi/cemac/educación/ocio/apuestas/barcos/supermercados), (f) LIA, stories/moments/canales, (g) ajustes completos, business y monetización.
6. **Cuidado con falsas promesas de dinero**: `MONEY_TRANSACTIONS_ENABLED = false` en `walletConfig.ts`; las pasarelas de recarga (Orange/MTN/Stripe) son intención/confirmación pendiente en móvil. La web debe mostrar el mismo estado honesto, no inventar cobros.
7. **Datos estáticos que conviene compartir como fuente única** entre móvil y web: `src/data/serviciosFinancieros.ts` (5 bancos GQ, 5 aseguradoras, opciones de inversión), `espacioDulce.ts`, `apuestasData/cemacData/mitaxiPlaces/serviciosBasicos/serviciosDiarios/serviciosPublicos/homeNews/chatWallpapers/emojiCategories/misCentros`.
8. Los archivos `.bak` de `app/(tabs)/` no deben replicarse; son restos de una iteración anterior.
