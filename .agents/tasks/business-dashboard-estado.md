# Business Dashboard — Estado visual actual

> Investigación de solo lectura. 2026-12-12.

---

## Resumen ejecutivo

El dashboard de empresa aprobada **existe y está visualmente completo** en código. No está en blanco por falta de pantallas: las pantallas están todas escritas. Está en blanco en producción porque la URL `https://egchat-app.vercel.app/admin/business` apunta al **panel de administración web** (`/admin/*`), que es una ruta de Vercel separada que no está implementada. El código de gestión para el dueño de empresa vive en `app/business/` (ruta móvil y `web-dashboard.tsx`) y no tiene ninguna contraparte web bajo `/admin/`.

Las 7 pantallas del flujo de empresa aprobada están implementadas con lógica real (fetch + modales). Los 4 bugs principales son: un **campo `type` vs `operation_type`** en el dashboard, una **respuesta mal desenvuelta** en `index.tsx`, un **mismatch de roles** en `employees.tsx`, y **claves i18n duplicadas** en `translations.ts` que producen valores erróneos en las pestañas del dashboard.

---

## 1. Pantallas y secciones

### `app/business/index.tsx` — Pantalla de entrada

Muestra tres estados según `company.status`:

| Estado | Lo que muestra |
|---|---|
| `approved` | Header gradiente naranja, badge "Verificada", grid de 6 accesos rápidos (Dashboard, Web, Cobrar, Catálogo, Empleados, Sucursales, Operaciones, QR), botón Directorio, botón Admin Panel (solo super_admin) |
| Cualquier estado no aprobado | Tarjeta de estado con icono y mensaje, botón "Ver estado", botón Directorio |
| Sin empresa | Landing oscuro con 8 feature cards, botón "Solicitar registro" |

**Dato implementado vs stub:** completamente implementado. Llama a `GET /api/business/my-company` y `SessionManager.getInstance().getUser()`.

### `app/business/dashboard.tsx` — Panel principal

5 pestañas horizontales desplazables:

| Pestaña | Contenido |
|---|---|
| **Inicio** | Grid 2×2 de KPI cards (ingresos del mes, empleados, sucursales, productos) + 4 acciones rápidas + lista de operaciones recientes |
| **Ventas** | PromoCard que redirige a `/business/catalog` |
| **Finanzas** | PromoCard que redirige a `/business/operations` |
| **Empleados** | PromoCard que redirige a `/business/employees` |
| **Sucursales** | PromoCard que redirige a `/business/branches` |

Las pestañas Ventas, Finanzas, Empleados y Sucursales son tarjetas promo que solo lanzan la pantalla especializada — no tienen contenido inline propio.

Header con 4 botones de acceso directo: Pedidos (`/business/orders`), Cobrar, QR, Configuración.

**Implementado:** KPI grid, operaciones recientes, acciones rápidas, pull-to-refresh, spinner con logo giratorio.

### `app/business/catalog.tsx` — Catálogo de productos

Lista de productos con imagen, nombre, precio, categoría y estado (disponible/no disponible). Modal de crear/editar con campos: nombre, descripción, precio, moneda, categoría, unidad, switch "disponible". Botones editar y eliminar por fila.

**Implementado completamente.** CRUD completo: `GET/POST/PUT/DELETE /api/business/my-company/catalog`.

### `app/business/operations.tsx` — Operaciones financieras

Lista de operaciones con tipo (venta/devolución/gasto/otro), importe, cliente y fecha. Header con dos KPI: ingresos totales y número de operaciones. Modal para registrar nueva operación con selector de tipo.

**Implementado completamente.** `GET/POST /api/business/my-company/operations`.

### `app/business/payment.tsx` — Cobros con EGPay

Lista de solicitudes de cobro (pendiente/pagado/expirado). Header con dos KPI: saldo EGPay y total cobrado. Modal para generar solicitud (importe, concepto, referencia) que devuelve un link compartible.

**Implementado completamente.** `GET /api/business/my-company/payments`, `GET /api/business/my-company/wallet`, `POST /api/business/my-company/payment-request`.

### `app/business/employees.tsx` — Gestión de empleados

Lista separada en "Invitaciones pendientes" y "Equipo activo". Avatar + nombre + teléfono + rol coloreado. Formulario inline para invitar por teléfono y selector de rol (staff, manager, admin, viewer). Botón eliminar por empleado (bloqueado para owner).

**Implementado completamente.** `GET /api/business/my-company/employees`, `POST /api/business/my-company/invite`, `DELETE /api/business/my-company/employees/:id`.

### `app/business/branches.tsx` — Sucursales

Lista de sucursales con nombre, ciudad, dirección, teléfono, badge "Principal". Formulario inline para añadir (nombre, ciudad, dirección, teléfono). Enlace a `/business/branch-detail` para horarios.

**Implementado completamente.** `GET /api/business/my-company/branches`, `POST /api/business/my-company/branches`.

### `app/business/web-dashboard.tsx` — Panel web

Panel diseñado para navegador (pantalla ancha). Sidebar oscuro colapsable con navegación a 6 secciones. Pantalla de login propia con teléfono + contraseña. Saldo en wallet en el pie del sidebar.

| Sección web | Estado |
|---|---|
| **Resumen** | Implementado: 4 KPI clickeables + lista de operaciones recientes |
| **Catálogo** | Implementado: tabla con columnas Producto / Categoría / Precio / Estado |
| **Operaciones** | Implementado: lista con tipo, cliente, fecha e importe coloreado |
| **Pagos** | Implementado: saldo + botón "Nueva solicitud" + tabla de historial + modal de generación con link copiable |
| **Sucursales** | **Stub** — `SimpleSection` con texto "Gestiona sucursales desde la app móvil" |
| **Empleados** | **Stub** — `SimpleSection` con texto "Gestiona tu equipo e invitaciones desde la app móvil" |

### `app/business/settings.tsx` — Configuración de empresa

Muestra nombre comercial + razón social + badge "Verificada". Switch para activar/desactivar perfil público. Contacto (teléfono, email, web). Links a Planes y a Editar información.

**Implementado.** `GET /api/business/my-company`, `PUT /api/business/my-company`.

---

## 2. Lo que está implementado vs lo que es stub/vacío

| Pantalla | Estado |
|---|---|
| `index.tsx` (entrada) | ✅ Implementado |
| `dashboard.tsx` | ✅ Implementado (pestañas internas son PromoCard hacia sub-pantallas) |
| `catalog.tsx` | ✅ CRUD completo |
| `operations.tsx` | ✅ CRUD completo |
| `payment.tsx` | ✅ Generación + historial completo |
| `employees.tsx` | ✅ Implementado |
| `branches.tsx` | ✅ Implementado |
| `settings.tsx` | ✅ Implementado |
| `qr.tsx` | ✅ Implementado (genera QR, comparte) |
| `orders.tsx` | ✅ Implementado (lista + filtro + cambio de estado) |
| `branch-detail.tsx` | ✅ Implementado (horarios por día) |
| `directory.tsx` | ✅ Implementado (búsqueda + filtro por categoría/ciudad) |
| `status.tsx` | ✅ Implementado |
| `plans.tsx` | ✅ Implementado |
| `register.tsx` | ✅ Implementado (parcialmente, 14 marcadores TODO) |
| `admin-panel.tsx` | ✅ Implementado (1300 líneas, 6 marcadores stub menores) |
| `company.tsx` | ✅ Implementado (1 marcador stub menor) |
| `web-dashboard.tsx` → Sucursales web | ⚠️ Stub (SimpleSection) |
| `web-dashboard.tsx` → Empleados web | ⚠️ Stub (SimpleSection) |

---

## 3. Acciones disponibles

| Acción | Dónde | Estado |
|---|---|---|
| Crear producto/servicio | `catalog.tsx` modal | ✅ |
| Editar producto | `catalog.tsx` modal | ✅ |
| Eliminar producto | `catalog.tsx` confirmación | ✅ |
| Registrar venta / gasto / devolución | `operations.tsx` modal | ✅ |
| Generar solicitud de cobro | `payment.tsx` modal | ✅ |
| Compartir link de cobro | `payment.tsx` Share API | ✅ |
| Invitar empleado | `employees.tsx` formulario inline | ✅ |
| Eliminar empleado | `employees.tsx` fila | ✅ |
| Añadir sucursal | `branches.tsx` formulario inline | ✅ |
| Editar horario de sucursal | `branch-detail.tsx` | ✅ |
| Activar/desactivar perfil público | `settings.tsx` switch | ✅ |
| Ver QR de empresa y compartirlo | `qr.tsx` | ✅ |
| Gestionar pedidos de clientes | `orders.tsx` | ✅ |
| Panel web con login propio | `web-dashboard.tsx` | ✅ (parcial) |

---

## 4. Problemas visuales y bugs evidentes en el código

### Bug 1 — `index.tsx` desenvuelve `company` de un wrapper inexistente
**Archivo:** `app/business/index.tsx:89`
```ts
const json = await res.json();
setCompany(json.company || null);
```
La API `GET /api/business/my-company` devuelve el objeto empresa **directamente** (sin wrapper `{ company: … }`), según `index.js:11678`. Con `json.company || null`, `company` siempre es `null` para un usuario aprobado. El dashboard nunca se muestra: el usuario ve la pantalla de landing (sin empresa) aunque tenga empresa aprobada.

Ésta es la causa más probable de que el panel se vea en blanco.

### Bug 2 — Campo `type` vs `operation_type` en operaciones recientes del dashboard
**Archivo:** `app/business/dashboard.tsx`, interfaz `DashboardData`
```ts
recentOperations: Array<{
  id: string;
  type: string;       // ← así lo llama el cliente
  ...
}>
```
El endpoint `GET /api/business/my-company/dashboard` selecciona `'id, type, amount, currency, created_at'` de `business_operations` (`index.js:12065`), pero el endpoint `GET /api/business/my-company/operations` usa `operation_type` como nombre de columna (`index.js:12438`). El cliente del dashboard usa `op.type === 'sale'` para colorear el icono: si la tabla real tiene la columna `operation_type` (no `type`), la fila siempre pinta el icono de "operación" genérica, no de "venta".

### Bug 3 — Roles del cliente incompatibles con los del servidor en `employees.tsx`
**Archivo:** `app/business/employees.tsx:171`
```ts
(['staff', 'manager', 'admin', 'viewer'] as EmployeeRole[]).map(...)
```
El servidor acepta: `['admin', 'branch_manager', 'sales', 'cashier', 'warehouse', 'accountant', 'employee', 'auditor']` (`index.js:11758`). El cliente envía `'staff'`, `'manager'` y `'viewer'` que el servidor rechaza con `400 INVALID_ROLE`. Solo `'admin'` coincide. El tipo `EmployeeRole` local también incluye `'owner'` como valor pero el rol `owner` tampoco es válido en el `validRoles` del servidor.

### Bug 4 — Claves i18n duplicadas en el bloque ES con valores distintos
**Archivo:** `src/translations.ts`

Las siguientes claves aparecen dos veces en el bloque `ES:` con valores distintos (el segundo sobrescribe al primero en JavaScript):

| Clave | Valor 1 (línea ~22-28) | Valor 2 (línea ~70-80) |
|---|---|---|
| `bizSalesTab` | `'Catálogo'` | `'Ventas'` |
| `bizTotalEmployees` | `'Empleados'` | `'Empleados activos'` |
| `bizNoOps` | `'Sin operaciones recientes'` | `'Sin operaciones este mes'` |
| `bizRecentOps` | `'Operaciones recientes'` | `'Operaciones recientes'` (igual) |
| `bizViewAll` | `'Ver todo'` | `'Ver todo'` (igual) |
| `bizSaved` | `'Guardado'` | `'Cambios guardados'` |
| `bizPublicProfile` | `'Perfil público'` | `'Perfil público'` (igual) |
| `bizPublicProfileDesc` | `'Visible en el directorio de empresas'` | `'Tu empresa aparece en el directorio'` |
| `bizUpgrade` | `'Mejorar plan'` | `'Mejorar plan'` (igual) |
| `bizPerMonth` | `'/mes'` | `'/mes'` (igual) |
| `bizNoBranches` | `'Sin sucursales registradas'` (line ~100) | `'Sin sucursales'` (line ~175) |
| `bizPaymentPaid/Pending/Expired` | Versión corta | Versión corta (mismo valor — OK) |

La pestaña "Ventas" del dashboard mostrará el texto `'Ventas'` (correcto) pero el tab key `bizSalesTab` fue concebido en la primera pasada como `'Catálogo'`. La duplicación no produce pantalla en blanco pero sí confusión y el valor final depende del orden de declaración en el objeto.

### Bug 5 — `settings.tsx` llama a `apiFetch('/api/business/my-company')` sin `{ company }` wrapper
**Archivo:** `app/business/settings.tsx:33`
```ts
const data = await apiFetch<Company>('/api/business/my-company', ...);
setCompany(data);
```
Aquí el código asigna la respuesta directamente, lo cual es correcto con la API real. Settings funciona bien.

### Bug 6 — `web-dashboard.tsx` llama al endpoint `/api/business/my-company` y espera `{ company: Company }`
**Archivo:** `app/business/web-dashboard.tsx:138`
```ts
const co = await apiFetch<{ company: Company }>('/api/business/my-company', ...);
setCompany(co.company);
```
Mismo problema que `index.tsx`. La API devuelve el objeto directamente, no envuelto. `co.company` será `undefined`, el panel web cargará la vista "No tienes empresa registrada" aunque el usuario tenga empresa aprobada.

---

## 5. Gaps: lo que promete `index.tsx` vs lo que existe

`index.tsx` (pantalla de empresa aprobada) enlaza a 6 rutas del grid + 2 secundarias:

| Ruta prometida | Archivo | Estado |
|---|---|---|
| `/business/dashboard` | `dashboard.tsx` | ✅ Existe |
| `/business/web-dashboard` | `web-dashboard.tsx` | ✅ Existe (sucursales/empleados web = stub) |
| `/business/payment` | `payment.tsx` | ✅ Existe |
| `/business/catalog` | `catalog.tsx` | ✅ Existe |
| `/business/employees` | `employees.tsx` | ✅ Existe |
| `/business/branches` | `branches.tsx` | ✅ Existe |
| `/business/operations` | `operations.tsx` | ✅ Existe |
| `/business/qr` | `qr.tsx` | ✅ Existe |
| `/business/directory` | `directory.tsx` | ✅ Existe |
| `/business/admin-panel` | `admin-panel.tsx` | ✅ Existe (solo super_admin) |

**No hay rutas rotas** en el grid de empresa aprobada. Las 10 rutas enlazadas tienen archivo.

El dashboard header enlaza a `/business/orders` que también existe (`orders.tsx`).

La única ruta enlazada que falta es desde `branches.tsx`: el botón "Horario" empuja a `/business/branch-detail` con params, y ese archivo existe (`branch-detail.tsx`).

### Gap funcional: `/admin/business` en Vercel

La URL original del reporte (`https://egchat-app.vercel.app/admin/business`) apunta a una ruta del **panel de administración web** de Vercel. No existe ningún archivo en `app/admin/` del repositorio ni ninguna build de Next.js/web para esa ruta. El panel de administración de empresas existe como pantalla nativa en `app/business/admin-panel.tsx` (accessible solo a `super_admin` desde el móvil) pero no como página web independiente. La URL de Vercel devuelve blanco/404 porque la ruta web `/admin/business` no está construida.

---

## Conclusiones y recomendaciones

### Fix crítico 1 — Desenvuelto incorrecto en `index.tsx` y `web-dashboard.tsx`

En `index.tsx:89` cambiar:
```ts
setCompany(json.company || null);
```
por:
```ts
setCompany(json.id ? json : null);
```
En `web-dashboard.tsx:138` cambiar:
```ts
const co = await apiFetch<{ company: Company }>('/api/business/my-company', ...);
setCompany(co.company);
```
por:
```ts
const co = await apiFetch<Company>('/api/business/my-company', ...);
setCompany(co);
```
Esto arregla que la pantalla de empresa aprobada nunca se muestre. Es el fix de mayor impacto.

### Fix crítico 2 — Roles de empleados

El backend ya define su propio set de roles. Hay dos opciones:
- Sincronizar `EmployeeRole` del cliente con los valores del servidor (`employee`, `admin`, `branch_manager`, `sales`, `cashier`, `warehouse`, `accountant`, `auditor`).
- O añadir `staff`, `manager`, `viewer` al array `validRoles` del servidor.

### Fix menor 3 — Duplicados en translations.ts

Eliminar la primera declaración de cada clave duplicada (bloque inicial del ES:, líneas ~15-35) y dejar solo la segunda, que tiene los valores más completos y correctos para el contexto del dashboard.

### Fix menor 4 — Campo `type` en dashboard

Verificar en la base de producción si la columna se llama `type` o `operation_type`. Si es `operation_type`, actualizar el select del dashboard endpoint (`index.js:12065`) para usar `operation_type` y actualizar la interfaz del cliente.

### No hay que hacer — Pantalla web `/admin/business`

Crear la URL `https://egchat-app.vercel.app/admin/business` requiere construir una aplicación web separada. El panel de administración nativo ya funciona en la app. La decisión de crear una web de administración es de producto, no un bug.
