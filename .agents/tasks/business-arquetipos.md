# EGCHAT Business — Arquetipos de dashboard por tipo de empresa

> Informe de solo lectura · Generado el 2026-12-02  
> Repo: `egchat-mobile/app/business/` · SQL: `PEGAR_business_TODO.sql`

---

## Resumen ejecutivo

El registro de empresa guarda un `category_id` que apunta a una de **17 categorías** en `business_categories`. El dashboard actual (`dashboard.tsx`) es completamente genérico: muestra los mismos 4 KPIs (ingresos, empleados, sucursales, productos) y las mismas 4 acciones rápidas para cualquier categoría.

No existe ningún enrutamiento por tipo: `index.tsx` hace `router.replace('/business/dashboard')` sin pasar la categoría, y el componente `dashboard.tsx` no lee `category_id` en ningún momento.

Las 17 categorías se agrupan naturalmente en **6 arquetipos** de dashboard que comparten necesidades funcionales. A continuación se detallan, con todas sus categorías, módulos, KPIs, acciones rápidas y color de acento.

---

## Las 17 categorías (fuente: `PEGAR_business_TODO.sql`, líneas INSERT INTO `business_categories`)

| # | Nombre | Icono | Color | Arquetipo |
|---|--------|-------|-------|-----------|
| 1 | Comercio / Tienda | 🛍️ | `#ec4899` | TIENDA |
| 2 | Restaurante / Alimentación | 🍽️ | `#f97316` | RESTAURANTE |
| 3 | Salud / Farmacia | 💊 | `#10b981` | SERVICIOS |
| 4 | Educación / Formación | 📚 | `#6366f1` | PROFESIONAL |
| 5 | Transporte / Logística | 🚗 | `#f59e0b` | TRANSPORTE |
| 6 | Tecnología / Informática | 💻 | `#3b82f6` | PROFESIONAL |
| 7 | Construcción / Inmobiliaria | 🏗️ | `#78716c` | PROFESIONAL |
| 8 | Belleza / Estética | 💄 | `#d946ef` | SERVICIOS |
| 9 | Hotelería / Turismo | 🏨 | `#0ea5e9` | RESTAURANTE |
| 10 | Agricultura / Ganadería | 🌱 | `#22c55e` | GENERAL |
| 11 | Pesca / Acuicultura | 🐟 | `#06b6d4` | GENERAL |
| 12 | Medios / Comunicación | 📺 | `#8b5cf6` | GENERAL |
| 13 | Finanzas / Seguros | 💰 | `#eab308` | PROFESIONAL |
| 14 | Servicios Profesionales | 👔 | `#64748b` | PROFESIONAL |
| 15 | Artesanía / Cultura | 🎨 | `#f43f5e` | GENERAL |
| 16 | ONG / Asociación | 🤝 | `#14b8a6` | GENERAL |
| 17 | Otros | ⚡ | `#94a3b8` | GENERAL |

---

## Cómo se guarda y lee la categoría hoy

### En el registro (`register.tsx`)

El formulario de 3 pasos llama a `GET /api/business/categories` para cargar la lista y la presenta como chips horizontales desplazables. El usuario selecciona un chip → se guarda `form.category_id` como UUID. El `POST /api/business/apply` envía el objeto completo incluyendo `category_id`.

```ts
// register.tsx:117-120
const res = await fetch(`${getApiBase()}/api/business/categories`, {
  headers: { Authorization: `Bearer ${token}` },
});
// Se asigna con setField('category_id', cat.id)
```

La categoría viaja como `category_id: UUID` al backend y se guarda en `business_companies.category_id`.

### En la lectura (`index.tsx` → `dashboard.tsx`)

`GET /api/business/my-company` devuelve la empresa con join a `business_categories`:

```js
// egchat-api/index.js:11666-11673
.select(`
  id, trade_name, legal_name, category_id, status, ...
  business_categories(id, name, icon, color),
  business_plans(id, name, price_monthly)
`)
```

La respuesta incluye `business_categories: { id, name, icon, color }`. Sin embargo, `index.tsx` solo usa `company.status` para enrutar, e ignora la categoría. El dashboard genérico nunca la lee.

**Consecuencia:** una peluquería y una empresa logística abren exactamente el mismo dashboard con los mismos módulos. La categoría está guardada pero nunca se usa para personalizar la experiencia.

---

## Pantallas y componentes reutilizables para todos los arquetipos

Estos componentes del dashboard actual aplican a cualquier tipo de empresa y deben mantenerse:

| Componente/pantalla | Ubicación | Por qué es reutilizable |
|---|---|---|
| KPI cards (ingresos, empleados, sucursales) | `dashboard.tsx:218-237` | Toda empresa necesita estos tres números |
| Gestión de empleados | `employees.tsx` | Universal |
| Gestión de sucursales + horarios | `branches.tsx`, `branch-detail.tsx` | Universal |
| Cobro por EGPay | `payment.tsx` | Universal |
| QR de empresa | `qr.tsx` | Universal |
| Directorio público | `directory.tsx` | Universal |
| Panel de administración | `admin-panel.tsx` | Acceso super_admin, universal |
| Configuración de empresa | `settings.tsx` | Universal |
| Planes y precios | `plans.tsx` | Universal |
| Tabla de operaciones financieras | `operations.tsx` | Universal (todos registran ingresos/gastos) |

---

## Los 6 arquetipos de dashboard

---

### ARQUETIPO 1 — TIENDA

**Categorías que lo usan:** Comercio / Tienda (1)  
**Color de acento:** `#ec4899` (rosa fuerte)  
**Concepto:** gestión de inventario en tiempo real, punto de venta y reposición.

#### 5 módulos específicos

| Módulo | Icono | Descripción |
|--------|-------|-------------|
| Inventario | 📦 | Stock por producto: unidades disponibles, umbral de alerta, historial de entradas/salidas. Tabla `business_catalog_items` con campo `quantity` (nuevo). |
| Punto de Venta (POS) | 🖥️ | Pantalla de cobro rápido: buscar producto, añadir al carrito, cobrar por EGPay o efectivo. `operation_type: sale` + `catalog_item_id`. |
| Devoluciones | 🔄 | Gestión de `operation_type: refund` vinculadas a una venta original. |
| Clientes frecuentes | 👥 | Historial de compras por cliente (campo `customer_name` en `business_operations`). |
| Caja del día | 💵 | Cierre diario: ingresos totales, gastos, beneficio neto, desglose por forma de pago. |

#### KPIs principales del dashboard

- **Ventas del día** — suma de `operation_type=sale` de hoy
- **Productos con stock bajo** — ítems del catálogo bajo umbral (requiere campo `quantity`)
- **Ticket medio** — `monthly_revenue / sale_count`
- **Productos activos** — total en catálogo con `available=true`

#### Acciones rápidas (4 botones)

1. **Nueva venta** → POS (cobro rápido)
2. **Actualizar stock** → catálogo con edición de cantidad
3. **Ver caja** → resumen financiero del día
4. **Cobrar por QR** → `payment.tsx`

---

### ARQUETIPO 2 — SERVICIOS

**Categorías que lo usan:** Belleza / Estética (8), Salud / Farmacia (3)  
**Color de acento:** `#d946ef` (morado vibrante para belleza) / `#10b981` (verde para salud)  
**Recomendación:** un acento único `#8b5cf6` (violeta) que cubra ambas o derivar por sub-categoría.  
**Concepto:** el tiempo del profesional es el producto. Agenda de citas como eje central.

#### 5 módulos específicos

| Módulo | Icono | Descripción |
|--------|-------|-------------|
| Agenda de citas | 📅 | Vista de calendario diario/semanal. Nueva tabla `business_appointments (id, company_id, branch_id, employee_id, customer_name, customer_phone, service_id, start_time, duration_min, status, notes)`. |
| Servicios del catálogo | ✂️ | `business_catalog_items` con `unit: 'sesión'` o `unit: 'hora'`. Duración como campo adicional en el catálogo. |
| Gestión de empleados/estilistas | 👤 | Agenda por profesional, carga de trabajo, disponibilidad. Extensión de `business_employees`. |
| Clientes VIP | ⭐ | Frecuencia de visitas, servicio favorito, fecha de última visita. Tabla futura `business_customers`. |
| Recordatorios automáticos | 🔔 | Notificación push 24h antes de la cita (integra con push_subscriptions existente). |

#### KPIs principales del dashboard

- **Citas de hoy** — count de `business_appointments` con `date=today`
- **Citas pendientes de confirmar** — `status=pending`
- **Ingresos de la semana** — `operation_type=sale` de los últimos 7 días
- **Próxima cita libre** — primer hueco disponible en la agenda

#### Acciones rápidas (4 botones)

1. **Nueva cita** → formulario de reserva
2. **Ver agenda** → calendario del día
3. **Confirmar citas pendientes** → listado de pendientes
4. **Cobrar servicio** → `payment.tsx`

---

### ARQUETIPO 3 — RESTAURANTE

**Categorías que lo usan:** Restaurante / Alimentación (2), Hotelería / Turismo (9)  
**Color de acento:** `#f97316` (naranja intenso)  
**Concepto:** gestión en tiempo real de mesas, pedidos y cocina.

#### 5 módulos específicos

| Módulo | Icono | Descripción |
|--------|-------|-------------|
| Plano de mesas | 🪑 | Vista visual del local: mesas libres (verde), ocupadas (rojo), reservadas (amarillo). Nueva tabla `business_tables (id, company_id, branch_id, number, capacity, status, current_order_id)`. |
| Carta / Menú | 🍽️ | `business_catalog_items` agrupados por categoría (entrantes, principales, postres, bebidas). Campo `category` del catálogo. |
| Pedidos en curso | 🛵 | Lista de `business_operations` con `status=pending`, actualizables a `completed` o `cancelled`. Vista tipo Kanban. |
| Delivery | 📦 | Pedidos a domicilio: dirección del cliente en `notes`, seguimiento de estado, integración con chat. |
| Reservas de mesa | 📆 | Similar a citas: `business_appointments` reutilizable con `metadata_json: { table_id, guests }`. |

#### KPIs principales del dashboard

- **Mesas ocupadas ahora** — `business_tables.status=occupied` / total
- **Pedidos pendientes** — `operation_type=sale, status=pending`
- **Ticket medio** — `monthly_revenue / sale_count`
- **Ingresos del día** — `operation_type=sale` de hoy

#### Acciones rápidas (4 botones)

1. **Nueva mesa** → asignar pedido a mesa libre
2. **Ver pedidos** → listado kanban
3. **Cobrar mesa** → `payment.tsx` con detalle de consumo
4. **Actualizar carta** → catálogo de menú

---

### ARQUETIPO 4 — PROFESIONAL

**Categorías que lo usan:** Educación / Formación (4), Tecnología / Informática (6), Construcción / Inmobiliaria (7), Finanzas / Seguros (13), Servicios Profesionales (14)  
**Color de acento:** `#6366f1` (índigo / azul profesional)  
**Concepto:** gestión de proyectos/contratos, facturación y agenda de clientes.

#### 5 módulos específicos

| Módulo | Icono | Descripción |
|--------|-------|-------------|
| Proyectos / Contratos | 📋 | Nueva tabla `business_projects (id, company_id, client_name, title, status, start_date, end_date, value, currency)`. Vista de pipeline. |
| Facturación | 🧾 | Generación de facturas PDF a partir de `business_operations`. Número de factura, desglose de servicios, estado de pago. |
| Agenda de reuniones | 🗓️ | `business_appointments` reutilizable como reuniones de cliente. |
| Base de clientes | 👥 | Tabla `business_customers` con historial de proyectos e importes facturados. |
| Documentos | 📁 | Almacenamiento de contratos y propuestas. Extensión de `documents_json` en `business_companies`. |

#### KPIs principales del dashboard

- **Proyectos activos** — `business_projects.status=active`
- **Facturado este mes** — `operation_type=sale` del mes
- **Facturas pendientes de cobro** — `status=pending`
- **Próxima reunión** — primera `business_appointment` futura

#### Acciones rápidas (4 botones)

1. **Nuevo proyecto** → alta de proyecto/contrato
2. **Crear factura** → basada en operaciones existentes
3. **Agendar reunión** → formulario de cita
4. **Cobrar honorarios** → `payment.tsx`

---

### ARQUETIPO 5 — TRANSPORTE

**Categorías que lo usan:** Transporte / Logística (5)  
**Color de acento:** `#f59e0b` (ámbar/amarillo)  
**Concepto:** gestión de flota, viajes activos y seguimiento en tiempo real.

#### 5 módulos específicos

| Módulo | Icono | Descripción |
|--------|-------|-------------|
| Flota de vehículos | 🚗 | Nueva tabla `business_fleet (id, company_id, plate, model, driver_user_id, status, last_location_json)`. Estado: disponible, en viaje, mantenimiento. |
| Viajes en curso | 📍 | Viajes activos: origen, destino, conductor, cliente, estado. Tabla `business_trips (id, company_id, vehicle_id, driver_id, customer_name, origin, destination, status, fare, started_at, ended_at)`. |
| Seguimiento GPS | 🗺️ | Integración con la ubicación del conductor (si tiene la app). Campo `last_location_json` en `business_fleet`. |
| Historial de viajes | 📊 | Viajes completados, ingresos por conductor, kilómetros recorridos. |
| Mantenimiento | 🔧 | Próxima revisión técnica, alertas de kilometraje. Campo `next_maintenance_at` en `business_fleet`. |

#### KPIs principales del dashboard

- **Vehículos disponibles** — `business_fleet.status=available` / total flota
- **Viajes activos** — `business_trips.status=active`
- **Ingresos del día** — tarifa acumulada de viajes completados hoy
- **Conductores activos** — `business_employees` con rol `driver`

#### Acciones rápidas (4 botones)

1. **Nuevo viaje** → asignar conductor y destino
2. **Ver flota** → estado de todos los vehículos
3. **Ver viajes activos** → mapa/lista en tiempo real
4. **Cobrar tarifa** → `payment.tsx`

---

### ARQUETIPO 6 — GENERAL

**Categorías que lo usan:** Agricultura / Ganadería (10), Pesca / Acuicultura (11), Medios / Comunicación (12), Artesanía / Cultura (15), ONG / Asociación (16), Otros (17)  
**Color de acento:** `#14b8a6` (teal, neutro y versátil)  
**Concepto:** el dashboard genérico actual ya cubre estas categorías. Es el fallback para tipos que no encajan en los cinco anteriores.

#### 5 módulos específicos

| Módulo | Icono | Descripción |
|--------|-------|-------------|
| Tablero general | 📊 | El dashboard actual: ingresos, empleados, sucursales, productos. |
| Catálogo flexible | 🗂️ | Productos o servicios genéricos. `business_catalog_items` existente. |
| Registro de operaciones | 💳 | Ventas, gastos y devoluciones. `operations.tsx` existente. |
| Equipo | 👤 | Gestión de empleados genérica. `employees.tsx` existente. |
| Perfil público | 🌐 | Aparición en el directorio. `directory.tsx` existente. |

#### KPIs principales del dashboard

- **Ingresos del mes** — `monthlyRevenue` del endpoint actual
- **Empleados activos** — `employees` del endpoint actual
- **Sucursales** — `branches` del endpoint actual
- **Productos activos** — `products` del endpoint actual

#### Acciones rápidas (4 botones)

1. **Cobrar** → `payment.tsx`
2. **Catálogo** → `catalog.tsx`
3. **Operaciones** → `operations.tsx`
4. **QR** → `qr.tsx`

Estas son exactamente las acciones rápidas del dashboard actual (`dashboard.tsx:261-270`), lo que confirma que el diseño existente ya es el arquetipo General correcto.

---

## Tablas nuevas necesarias por arquetipo

| Tabla | Arquetipo | Campos mínimos |
|-------|-----------|----------------|
| `business_appointments` | SERVICIOS, RESTAURANTE, PROFESIONAL | `id, company_id, branch_id, employee_id, customer_name, customer_phone, service_id, start_time, duration_min, status, notes, metadata_json` |
| `business_tables` | RESTAURANTE | `id, company_id, branch_id, number, capacity, status, current_order_id` |
| `business_projects` | PROFESIONAL | `id, company_id, client_name, title, status, start_date, end_date, value, currency` |
| `business_fleet` | TRANSPORTE | `id, company_id, plate, model, driver_user_id, status, last_location_json, next_maintenance_at` |
| `business_trips` | TRANSPORTE | `id, company_id, vehicle_id, driver_id, customer_name, origin, destination, status, fare, currency, started_at, ended_at` |
| `business_customers` | SERVICIOS, PROFESIONAL | `id, company_id, name, phone, email, notes, created_at` |

El campo `quantity` (stock) falta en `business_catalog_items` para el arquetipo TIENDA.

---

## Cómo implementar el enrutamiento por arquetipo

### Lógica de mapeo (category_id → arquetipo)

El endpoint `GET /api/business/my-company` ya devuelve `business_categories: { id, name, icon, color }`. El cliente puede derivar el arquetipo a partir del nombre de la categoría:

```ts
// Ejemplo de función de mapeo (a añadir en src/utils/businessArchetype.ts)
const ARCHETYPE_MAP: Record<string, string> = {
  'Comercio / Tienda':          'TIENDA',
  'Restaurante / Alimentación': 'RESTAURANTE',
  'Hotelería / Turismo':        'RESTAURANTE',
  'Salud / Farmacia':           'SERVICIOS',
  'Belleza / Estética':         'SERVICIOS',
  'Educación / Formación':      'PROFESIONAL',
  'Tecnología / Informática':   'PROFESIONAL',
  'Construcción / Inmobiliaria':'PROFESIONAL',
  'Finanzas / Seguros':         'PROFESIONAL',
  'Servicios Profesionales':    'PROFESIONAL',
  'Transporte / Logística':     'TRANSPORTE',
};

export function getArchetype(categoryName?: string): string {
  return ARCHETYPE_MAP[categoryName ?? ''] ?? 'GENERAL';
}
```

Una alternativa más robusta es agregar un campo `archetype` a la tabla `business_categories` directamente. Eso evita el mapeo por nombre de cadena y permite cambiar categorías sin tocar el cliente.

### Punto de enrutamiento en `index.tsx`

La línea 100 de `index.tsx` hace `router.replace('/business/dashboard')`. Bastaría con pasar un parámetro o usar rutas por arquetipo:

```ts
// Opción A: parámetro de ruta
router.replace(`/business/dashboard?archetype=${archetype}`);

// Opción B: rutas separadas
// app/business/dashboard-tienda.tsx
// app/business/dashboard-servicios.tsx
// etc.
```

La opción A reutiliza el componente único y condiciona el contenido con `useLocalSearchParams`. La opción B es más mantenible a largo plazo y permite pruebas independientes por tipo.

---

## Estado de los bugs conocidos que afectan la experiencia

Del archivo `business-redesign/review.md` (revisión en `bbabfcb0`):

1. **Dashboard KPI de productos siempre 0** — el endpoint de dashboard ya usa la tabla correcta (`business_catalog_items`) en la versión del `egchat-api/index.js` local (línea 12061). Verificado.
2. **Columna `type` vs `operation_type`** — el endpoint actual usa `operation_type` correctamente. El cliente `dashboard.tsx:266` hace `op.operation_type ?? op.type` como fallback; el tipo TypeScript declara ambos. No hay bug activo en este archivo.
3. **Roles de empleados** — `employees.tsx` usa roles inventados (`staff`, `manager`, `viewer`) que el servidor rechaza. Este bug bloquea el módulo de empleados en todos los arquetipos.
4. **web-dashboard.tsx** — desestructura `co.company` donde el servidor devuelve el objeto directamente. No afecta a la app nativa.
5. **Claves i18n duplicadas** — 26 claves `biz*` duplicadas en los 4 bloques. Las claves del dashboard de gestión (Phase 3) quedan sobreescritas por las de fases anteriores.

Estos bugs deben corregirse antes de que el enrutamiento por arquetipo resulte visible al usuario, porque afectan a módulos (empleados, finanzas) comunes a todos los arquetipos.

---

## Recomendaciones de implementación (ordenadas)

1. **Corregir bugs bloqueantes** (roles, i18n duplicadas) antes de cualquier trabajo de arquetipo. Son globales.
2. **Añadir campo `archetype` a `business_categories`** en SQL — una columna `TEXT` con los 6 valores. Más robusto que el mapeo por nombre.
3. **Crear `src/utils/businessArchetype.ts`** con la función `getArchetype()` y el mapa de colores y acento por arquetipo.
4. **Modificar `index.tsx`** para pasar el arquetipo al dashboard vía `router.replace`.
5. **Implementar el arquetipo SERVICIOS primero** (Belleza + Salud): tiene el mayor impacto percibido por el usuario (peluquería fue el ejemplo exacto que dio), y `business_appointments` es la tabla nueva más simple. El resto de arquetipos reutilizan esa tabla.
6. **Arquetipo TIENDA segundo**: añadir `quantity` a `business_catalog_items` (una columna) y construir la pantalla POS encima del catálogo existente.
7. **Arquetipos RESTAURANTE y PROFESIONAL** después: más tablas nuevas, más pantallas.
8. **TRANSPORTE último**: requiere integración GPS, el trabajo de cliente más complejo.
9. **GENERAL permanece el default**: cualquier categoría sin arquetipo explícito cae aquí y funciona con lo que ya existe.
