# Diagnóstico — Fiscal Mini-App EGCHAT
Generado: 2026-11-12  
Worktree cliente: `/Users/raymonreddintone/egchat-fiscal-client/egchat-mobile/` (rama `fiscal-miniapp`)  
Backend: `/Users/raymonreddintone/egchat-api-entrega/index.js` (rama `fiscal-miniapp`)

---

## (a) Ubicación de Mini-Apps y Sección Servicios Gov

### Catálogo de Mini-Apps
| Fichero | Líneas clave |
|---|---|
| `src/miniapps/miniAppsStore.ts` | L1–L200 completo: tipos, catálogo `MINI_APPS[]`, categorías, historial, favoritos |
| `src/miniapps/miniAppsStore.ts` | L13: tipo `MiniAppCategory` incluye `'government'` |
| `src/miniapps/miniAppsStore.ts` | L73–L80: entrada **`servicios_gov`** con `category: 'government'`, `icon: 'government'`, `accentColor: '#6366f1'`, `url: 'https://egchat-v2.vercel.app/servicios-diarios'`, `developer: 'Gobierno GQ'` |
| `src/miniapps/miniAppsStore.ts` | L130: categoría `government: { label: 'Gobierno', emoji: '🏛️' }` |
| `src/miniapps/MiniAppIcon.tsx` | Iconos SVG por nombre (incluye `'government'`) |
| `src/miniapps/MiniAppRuntime.tsx` | Sandboxed WebView + bridge de permisos |

### Pantalla tienda de Mini-Apps
| Fichero | Líneas clave |
|---|---|
| `app/mini-apps.tsx` | Pantalla completa de tienda, mosaico 4 columnas |
| `app/mini-apps.tsx` | L24–L30: `NATIVE_MINI_APP_ROUTES` — `servicios_gov` mapea a `'/(tabs)/servicios'` (abre la tab directamente, NO el player) |
| `app/mini-apps.tsx` | L33–L45: `openApp()` — si hay ruta nativa la usa; si no, navega a `mini-app-player` con `url`, `title`, `appId` |
| `app/mini-app-player.tsx` | Player WebView que recibe `url`, `title`, `appId`, `permissions` como params de ruta |

### Sección Servicios Gov dentro de la tab Servicios
| Fichero | Líneas clave |
|---|---|
| `app/(tabs)/servicios.tsx` | L1–579+ — pantalla principal de la tab Servicios |
| `app/(tabs)/servicios.tsx` | ~L60–L96: `SERVICE_SECTIONS_BASE` — 5 secciones: `basicos`, `financieros`, `publicos`, `diarios`, `herramientas` |
| `app/(tabs)/servicios.tsx` | Sección `'publicos'` (L73–L83): contiene `electricidad`, `agua`, `salud`, `educacion`, `correos`, **`impuestos`** |
| `app/(tabs)/servicios.tsx` | ~L200–L230: `MODAL_SERVICES[]` lista los ids que abren modal inline; `impuestos` incluido |
| `app/(tabs)/servicios.tsx` | ~L230–L248: `ROUTE_SERVICES` — `mitaxi`, `cemac`, `ocio`, `apuestas`, `lia`, `barcos`, `ajustes`, `historial`, `actividad` |
| `src/components/services/ImpuestosModal.tsx` | Modal completo DGI: `consultarDGI` → `pagarDGI` |
| `src/components/services/ElectricidadModal.tsx` | Modal SEGESA (electricidad) |
| `app/(tabs)/_layout.tsx` | Tab `servicios` registrada con icono `'services'` (4 cuadros redondeados) |

---

## (b) Patrón para dar de alta una tarjeta nueva en Servicios Gov

Hay dos variantes según el tipo de tarjeta:

### Variante A — Servicio que abre modal inline (consultar + pagar)
Es el patrón de `ImpuestosModal`, `ElectricidadModal`, `AguaModal`, etc.

**1. Añadir el id al array `SERVICE_SECTIONS_BASE`** en `app/(tabs)/servicios.tsx`:
```ts
// En la sección que corresponda (ej. 'publicos')
{ id: 'nuevo_servicio', svgIcon: 'gobierno', labelKey: 'nuevaClaveI18n', color: '#1B3A6B' },
```

**2. Añadir el id a `MODAL_SERVICES`** (mismo fichero, ~L200):
```ts
const MODAL_SERVICES = [
  ...
  'nuevo_servicio',
];
```

**3. Crear el componente modal** `src/components/services/NuevoServicioModal.tsx`  
Esqueleto basado en `ImpuestosModal.tsx`:
```tsx
export const NuevoServicioModal: React.FC<{ visible: boolean; onClose: () => void }> = ...
// Usar FinancialModuleShell o ServiceModuleShell como contenedor
// Estados: 'home' | 'form' | 'success'
// Llamar serviciosAPI.consultar*(ref) → listar facturas → serviciosAPI.pagar*(id, pin)
```

**4. Re-exportar desde `src/components/services/index.ts`** y añadir el `import` + el `<NuevoServicioModal>` al `return` de `ServiciosScreenInner` en `servicios.tsx`.

**5. Añadir las claves i18n** (`labelKey`, textos internos) en `src/translations.ts` para los 4 idiomas (ES/FR/EN/PT).

### Variante B — Mini-App gov con WebView (player)
Para un servicio externo que tiene URL propia:

**1. Añadir entrada en `MINI_APPS`** en `src/miniapps/miniAppsStore.ts`:
```ts
{
  id: 'nuevo_gov',
  name: 'Nombre Visible',
  get description() { return tr('clavei18n'); },
  icon: 'government',           // nombre de icono en MiniAppIcon.tsx
  accentColor: '#1B3A6B',
  url: 'https://url-del-servicio.gq',
  category: 'government',
  permissions: ['payment'],
  verified: true,
  developer: 'Gobierno GQ',
  installsCount: 0,
},
```

**2. Si tiene pantalla nativa**, añadir entrada en `NATIVE_MINI_APP_ROUTES` en `app/mini-apps.tsx`:
```ts
nuevo_gov: '/ruta-nativa',
```
Sin esa línea, el player WebView (`mini-app-player.tsx`) abrirá la URL automáticamente.

---

## (c) Patrón de autenticación / sesión (cómo se lee el token del usuario)

### Almacenamiento del token (cliente)
- **Nativo (iOS/Android):** `expo-secure-store` → clave `'egchat_token'`
- **Web:** `localStorage` → clave `'egchat_token'`
- **Función de acceso:** `getToken()` en `src/api.ts` (L22–L28) — asíncrona, devuelve `string | null`
- **Al guardar:** `setToken(t)` también escribe en `PushKit.setAuthToken(t)` para que Swift registre el token VoIP
- **Al borrar:** `clearToken()` limpia SecureStore + AsyncStorage + sessionManager

### En `SessionManager` (`src/sessionManager.ts`)
- `sessionManager.getUser()` devuelve el usuario cacheado (usado en tabs para acceso offline)
- `sessionManager.saveSession(user, token)` persiste sesión completa

### En pantallas / hooks
Patrón estándar en tabs y pantallas:
```ts
// Al montar: cargar desde caché (síncrono, sin spinner)
SessionManager.getInstance().getUser().then(u => setUser(u))
// Luego refrescar desde servidor
authAPI.me().then(u => setUser(u))
```

### En el backend (`index.js`)
**Middleware `auth`** (L266–L279):
```js
const auth = (req, res, next) => {
  const token = parseBearerToken(req.headers.authorization)
             || req.headers['x-auth-token']
             || req.query._t;
  if (!token) return res.status(401).json({ message: 'Token requerido' });
  try {
    req.user = verifyToken(token);  // jwt.verify → { id, phone, ... }
    next();
  } catch {
    res.status(401).json({ message: 'Token inválido o expirado' });
  }
};
```
Tras `auth`, el usuario está en `req.user.id` y `req.user.phone`.

**`authFromQuery`** (L281–L294): igual pero también acepta `?token=...` en la query string (usado para SSE).

**`requireAdmin`** (L296–L311): exige además `payload.type === 'admin'`.

---

## (d) Componentes visuales reutilizables encontrados

### Shell / contenedores modales
| Componente | Fichero | Uso |
|---|---|---|
| `FinancialModuleShell` | `src/components/services/FinancialModuleUI.tsx` | Modal bottom-sheet para servicios financieros; acepta `fixedTop`, `headerGradient`, `headerAction`, `onRefresh` |
| `ServiceModuleShell` | `src/components/services/ServiceModuleUI.tsx` | Modal bottom-sheet con `KeyboardAvoidingView`; más simple, para servicios básicos |

### Formulario y acciones
| Componente | Fichero | Props clave |
|---|---|---|
| `FormField` | `ServiceModuleUI.tsx` | `placeholder`, `value`, `onChangeText`, `keyboardType`, `maxLength` |
| `PrimaryButton` | `ServiceModuleUI.tsx` | `label`, `onPress`, `disabled`, `color` |
| `HomeGridItem` | `ServiceModuleUI.tsx` | Ítem de grid 3 columnas con icono, label y desc |

### UI módulos públicos (electricidad/agua/impuestos)
| Componente | Fichero | Uso |
|---|---|---|
| `ServiceOptionRow` | `PublicModuleUI.tsx` | Fila seleccionable con icono, label, sub y color acento |
| `FacturaResultCard` | `PublicModuleUI.tsx` | Tarjeta de resultado con periodo, vencimiento, importe y estado |
| `PayMethodPicker` | `PublicModuleUI.tsx` | Selector de método de pago (wallet, tarjeta, etc.) |
| `UtilityProviderBanner` | `PublicModuleUI.tsx` | Banner de proveedor (SEGESA/SNGE) con gradient y stepper |
| `SegesaLogo` | `PublicModuleUI.tsx` | SVG logo SEGESA |
| `SngeLogo` | `PublicModuleUI.tsx` | SVG logo SNGE |

### UI general de la app
| Componente | Fichero | Notas |
|---|---|---|
| `EGChatHeader` | `src/components/EGChatHeader.tsx` | Header estándar con clima, notificaciones y menú |
| `ServiceIcon` | `src/components/ServiceIcon.tsx` | Iconos SVG por nombre para servicios |
| `MiniAppIcon` | `src/miniapps/MiniAppIcon.tsx` | Iconos SVG por nombre para mini-apps |
| `EGAvatar` | `src/components/ui/EGAvatar.tsx` | Avatar con fallback a iniciales |
| `LiaAvatar` | `src/components/LiaAvatar.tsx` | Avatar animado de LIA |
| `TabErrorBoundary` | `src/components/TabErrorBoundary.tsx` | Error boundary para tabs |
| `LinearGradient` colors `['#00C8A0','#00B4E6']` | Patrón de cabeceras de toda la app | start={x:0,y:0} end={x:1,y:0} |

### Patrón de PIN para pagos
```ts
const { runWithPin } = usePaymentPin(); // src/context/PaymentPinContext.tsx
const result = await runWithPin(pin => serviciosAPI.pagarDGI(id, pin), 'Introduce tu PIN');
```
Se usa en todos los modales de pago (`ImpuestosModal`, `ElectricidadModal`, etc.).

---

## (e) Patrón de ruta del backend (estructura de un endpoint típico en index.js)

### Estructura canónica de un endpoint protegido con wallet

```js
app.post('/api/servicios/<proveedor>/pagar', auth, walletLimiter, async (req, res) => {
  // 1. Validar body
  const { factura_id, pin } = req.body;
  if (!factura_id) return res.status(400).json({
    message: 'factura_id requerido: se paga una factura consultada, no un importe libre',
    code: 'BILL_ID_REQUIRED',
  });

  // 2. Lógica de negocio (helper interno)
  const out = await servicePay('<proveedor>', factura_id, req.user.id);
  if (!out.ok) return res.status(out.http || 400).json(out);

  // 3. Registrar orden de servicio
  await createServiceOrder(req.user.id, '<proveedor>', 'pagar',
    out.response.importe, out.response.bill_id, req.body, out.response);

  // 4. Responder
  res.json(out.response);
  // out.response = { bill_id, importe, balance, journal_id, message }
});
```

### Estructura canónica de un endpoint de consulta (sin cobro)

```js
app.post('/api/servicios/<proveedor>/consultar', auth, async (req, res) => {
  const { contrato } = req.body;   // o 'nif' para DGI
  if (!contrato) return res.status(400).json({
    message: 'Numero de contrato requerido', code: 'VALIDATION_ERROR'
  });
  const out = await serviceConsult('<proveedor>', String(contrato), req.user.id);
  if (!out.ok) return res.status(502).json(out);
  await createServiceOrder(req.user.id, '<proveedor>', 'consultar', 0, String(contrato), req.body, out);
  res.json(out);
  // out = { ok, contract, importe, estado, facturas: BillFactura[] }
});
```

### Rutas existentes de Servicios Gov (backend index.js)
| Ruta | Método | Middleware | Línea aprox. |
|---|---|---|---|
| `/api/servicios/tarifas` | GET | `auth` | 5979 |
| `/api/servicios/segesa/consultar` | POST | `auth` | 6067 |
| `/api/servicios/segesa/pagar` | POST | `auth`, `walletLimiter` | 6076 |
| `/api/servicios/snge/consultar` | POST | `auth` | 6088 |
| `/api/servicios/snge/pagar` | POST | `auth`, `walletLimiter` | 6097 |
| `/api/servicios/dgi/consultar` | POST | `auth` | 6109 |
| `/api/servicios/dgi/pagar` | POST | `auth`, `walletLimiter` | 6118 |
| `/api/servicios/facturas/cargar` | POST | `auth`, `requireAdmin` | 6132 |
| `/api/servicios/facturas` | GET | `auth` | 6168 |
| `/api/servicios/solicitud` | POST | `auth` | 6202 |
| `/api/servicios/solicitudes` | GET | `auth` | 6243 |
| `/api/servicios/correos/enviar` | POST | `auth`, `walletLimiter` | 6257 |
| `/api/servicios/orders` | GET | `auth` | 6284 |

### Rate limiters disponibles
- `auth` — middleware JWT, extrae `req.user.id`
- `walletLimiter` — 60 ops / 10 min por IP (usar en cualquier ruta que descuente saldo)
- `authLimiter` — 50 intentos / 15 min (login/registro)
- `kycLimiter` — 40 req / hora
- `pinLimiter` — 20 intentos / 15 min
- `requireAdmin` — solo tokens con `type: 'admin'`

### Tipo `BillFactura` (contrato cliente ↔ backend)
```ts
interface BillFactura {
  id: string;
  provider: 'segesa' | 'snge' | 'dgi';  // extender para nuevo proveedor
  contract_ref: string;
  amount: number;
  currency: string;
  period?: string | null;
  concept?: string | null;
  due_date?: string | null;
  status: 'pending' | 'paid' | 'void';
  paid_at?: string | null;
}
```
Definida en `src/api.ts` L899.

---

## Resumen de ficheros relevantes para implementación fiscal

```
egchat-mobile/
├── app/(tabs)/servicios.tsx          ← Añadir tarjeta nueva aquí (MODAL_SERVICES + render)
├── app/(tabs)/_layout.tsx            ← Tab 'servicios' registrada
├── app/mini-apps.tsx                 ← Tienda, NATIVE_MINI_APP_ROUTES
├── app/mini-app-player.tsx           ← WebView player para mini-apps externas
├── src/api.ts                        ← serviciosAPI + BillFactura (L899+)
├── src/miniapps/miniAppsStore.ts     ← Catálogo MINI_APPS, servicios_gov en L73
├── src/components/services/
│   ├── ImpuestosModal.tsx            ← Patrón de referencia para nueva tarjeta fiscal
│   ├── ElectricidadModal.tsx         ← Patrón SEGESA (consultar + pagar)
│   ├── AguaModal.tsx                 ← Patrón SNGE
│   ├── FinancialModuleUI.tsx         ← Shell modal reutilizable
│   ├── ServiceModuleUI.tsx           ← FormField, PrimaryButton, ServiceModuleShell
│   ├── PublicModuleUI.tsx            ← ServiceOptionRow, FacturaResultCard, PayMethodPicker
│   └── index.ts                      ← Re-exportaciones
├── src/context/PaymentPinContext.tsx  ← runWithPin() para confirmar pagos
└── src/translations.ts               ← Añadir claves ES/FR/EN/PT

egchat-api-entrega/
└── index.js
    ├── L260–L311: middlewares auth / authFromQuery / requireAdmin
    ├── L6067–6284: todas las rutas /api/servicios/*
    └── Patrón: serviceConsult() + servicePay() + createServiceOrder()
```
