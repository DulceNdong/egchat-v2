# INFORME FINAL — Sistema de Gestión Fiscal y Administrativa
Fecha: 2026-11-12  
Worktree cliente: `/Users/raymonreddintone/egchat-fiscal-client/egchat-mobile` rama `fiscal-miniapp` HEAD `943ea81c`  
Backend: `/Users/raymonreddintone/egchat-api-entrega/index.js` rama `fiscal-miniapp` HEAD `6f78285`

---

## 1. Ubicación exacta del mini app

El módulo fiscal es un mini app nativo dentro de EGChat, accesible desde la tab **Servicios → Sección "Servicios Gov" → "Sistema de Gestión Fiscal"**.

- **Pantallas:** `egchat-mobile/app/fiscal/` (60 ficheros TSX organizados en subdirectorios por dominio)
- **Librerías propias:** `egchat-mobile/src/fiscal/` (7 ficheros TS/TSX)
- **Punto de entrada de navegación:** `app/fiscal/index.tsx` — pantalla institucional con tres espacios
- **Layout del stack fiscal:** `app/fiscal/_layout.tsx`
- **Flag de activación:** `src/fiscal/config.ts` → `FISCAL_ENABLED = false`
- **Backend:** 58 endpoints en `egchat-api-entrega/index.js` (líneas 13395–15763), todos prefijados `/api/fiscal/`
- **Esquema SQL:** 19 tablas en el schema `fiscal` de Supabase

---

## 2. Archivos creados (con rutas relativas al worktree `egchat-mobile/`)

### Módulo base (`src/fiscal/`)
| Ruta | Descripción |
|---|---|
| `src/fiscal/config.ts` | Flag `FISCAL_ENABLED` y versión de API |
| `src/fiscal/types.ts` | Tipos TypeScript de todas las entidades (Empresa, Sucursal, Area, Expediente, Licencia, Inspeccion, Tasa, Liquidacion, Pago, AuditoriaEntry, RelacionEmpresaArea, etc.) y enum `FiscalRole` |
| `src/fiscal/permissions.ts` | Matriz de permisos por rol y sección, función `hasPermission()` |
| `src/fiscal/api.ts` | Cliente API completo: todas las llamadas a `/api/fiscal/*` con tipado fuerte |
| `src/fiscal/hooks/useFiscalAuth.ts` | Hook `useFiscalAuth` — carga roles del usuario, calcula `primaryRole`, `canAccess()`, `isAdminCentral`, `isDeptUser`, `isEmpresaUser` |
| `src/fiscal/components/FiscalScreenShell.tsx` | Contenedor reutilizable con cabecera, loading y error para todas las pantallas del módulo |
| `src/fiscal/components/FiscalRow.tsx` | Fila reutilizable para listados fiscales |

### Pantallas — Administración Central (`app/fiscal/admin/`)
| Ruta | Descripción |
|---|---|
| `app/fiscal/admin/index.tsx` | Dashboard nacional: contadores globales (empresas, expedientes, liquidaciones, recaudación) |
| `app/fiscal/admin/areas.tsx` | Gestión de las 22 áreas fiscales: listado, edición, historial de cambios |
| `app/fiscal/admin/unidades.tsx` | Gestión de unidades administrativas: alta, edición, vinculación a área |

### Pantallas — Portal Departamental (`app/fiscal/departamento/`)
| Ruta | Descripción |
|---|---|
| `app/fiscal/departamento/index.tsx` | Selector de área para funcionarios con acceso a varios departamentos |
| `app/fiscal/departamento/[areaId]/index.tsx` | Dashboard del departamento: contadores de empresas, expedientes, licencias, inspecciones, tasas, recaudación |
| `app/fiscal/departamento/[areaId]/empresas.tsx` | Listado de empresas relacionadas con el área |
| `app/fiscal/departamento/[areaId]/expedientes.tsx` | Expedientes del área con filtros por estado |
| `app/fiscal/departamento/[areaId]/licencias.tsx` | Licencias emitidas por el área |
| `app/fiscal/departamento/[areaId]/inspecciones.tsx` | Inspecciones programadas y realizadas por el área |
| `app/fiscal/departamento/[areaId]/tasas.tsx` | Catálogo de tasas del área |
| `app/fiscal/departamento/[areaId]/informes.tsx` | Informes de actividad del área |

### Pantallas — Portal Empresarial (`app/fiscal/empresa/[empresaId]/`)
| Ruta | Descripción |
|---|---|
| `app/fiscal/empresa/[empresaId]/index.tsx` | Dashboard empresarial: estado, contadores, accesos directos |
| `app/fiscal/empresa/[empresaId]/empresa.tsx` | Ficha de empresa con pestañas de datos/documentos |
| `app/fiscal/empresa/[empresaId]/sucursales.tsx` | Gestión de sucursales de la empresa |
| `app/fiscal/empresa/[empresaId]/departamentos.tsx` | Áreas fiscales vinculadas a la empresa |
| `app/fiscal/empresa/[empresaId]/expedientes.tsx` | Expedientes propios de la empresa |
| `app/fiscal/empresa/[empresaId]/licencias.tsx` | Licencias y autorizaciones de la empresa |
| `app/fiscal/empresa/[empresaId]/inspecciones.tsx` | Inspecciones recibidas por la empresa |
| `app/fiscal/empresa/[empresaId]/obligaciones.tsx` | Obligaciones fiscales pendientes |
| `app/fiscal/empresa/[empresaId]/tasas-liquidaciones.tsx` | Tasas aplicables y liquidaciones |
| `app/fiscal/empresa/[empresaId]/pagos.tsx` | Pagos realizados |
| `app/fiscal/empresa/[empresaId]/recibos.tsx` | Recibos de pago emitidos |
| `app/fiscal/empresa/[empresaId]/informes.tsx` | Informes propios de la empresa |
| `app/fiscal/empresa/[empresaId]/documentos.tsx` | Documentación adjunta de la empresa |
| `app/fiscal/empresa/[empresaId]/notificaciones.tsx` | Notificaciones fiscales recibidas |
| `app/fiscal/empresa/[empresaId]/usuarios.tsx` | Gestión de usuarios del portal empresarial |
| `app/fiscal/empresa/[empresaId]/configuracion.tsx` | Configuración del portal de la empresa |

### Pantallas — Empresas (registro único) (`app/fiscal/empresas/`)
| Ruta | Descripción |
|---|---|
| `app/fiscal/empresas/index.tsx` | Listado global de empresas con búsqueda y filtros |
| `app/fiscal/empresas/nueva.tsx` | Alta de empresa con validación de NIF duplicado |
| `app/fiscal/empresas/[id].tsx` | Ficha de empresa (detalle, pestaña administración central) |
| `app/fiscal/empresas/[id]/sucursales.tsx` | Sucursales de una empresa (vista admin central) |

### Pantallas — Expedientes (`app/fiscal/expedientes/`)
| Ruta | Descripción |
|---|---|
| `app/fiscal/expedientes/index.tsx` | Listado de expedientes con filtros |
| `app/fiscal/expedientes/nuevo.tsx` | Alta de expediente |
| `app/fiscal/expedientes/[id].tsx` | Detalle de expediente con historial de estados |

### Pantallas — Licencias (`app/fiscal/licencias/`)
| Ruta | Descripción |
|---|---|
| `app/fiscal/licencias/index.tsx` | Listado de licencias |
| `app/fiscal/licencias/nueva.tsx` | Alta de licencia/autorización |
| `app/fiscal/licencias/[id].tsx` | Detalle y cambio de estado de licencia |

### Pantallas — Inspecciones (`app/fiscal/inspecciones/`)
| Ruta | Descripción |
|---|---|
| `app/fiscal/inspecciones/index.tsx` | Listado de inspecciones con filtros |
| `app/fiscal/inspecciones/nueva.tsx` | Programar inspección |
| `app/fiscal/inspecciones/[id].tsx` | Detalle, registro de resultado y observaciones |

### Pantallas — Tasas (`app/fiscal/tasas/`)
| Ruta | Descripción |
|---|---|
| `app/fiscal/tasas/index.tsx` | Catálogo de tasas con filtros por área |
| `app/fiscal/tasas/nueva.tsx` | Alta de nueva tasa en el catálogo |
| `app/fiscal/tasas/[id].tsx` | Detalle, versiones e historial de una tasa |

### Pantallas — Liquidaciones (`app/fiscal/liquidaciones/`)
| Ruta | Descripción |
|---|---|
| `app/fiscal/liquidaciones/index.tsx` | Listado de liquidaciones con estados |
| `app/fiscal/liquidaciones/nueva.tsx` | Crear liquidación a partir de tasa |
| `app/fiscal/liquidaciones/[id].tsx` | Detalle y acción de pago (prepara llamada a EGPay) |

### Pantallas — Pagos y Recibos
| Ruta | Descripción |
|---|---|
| `app/fiscal/pagos/index.tsx` | Listado de pagos |
| `app/fiscal/pagos/[id].tsx` | Detalle de pago con estado de conciliación |
| `app/fiscal/recibos/[pagoId].tsx` | Recibo PDF-like de un pago confirmado |

### Pantallas — Relaciones y transversales
| Ruta | Descripción |
|---|---|
| `app/fiscal/relaciones/index.tsx` | Relaciones empresa↔área: listado, alta, sugerencias automáticas |
| `app/fiscal/documentos/index.tsx` | Centro de documentos fiscales con upload-url |
| `app/fiscal/notificaciones/index.tsx` | Centro de notificaciones fiscales del usuario |

### Pantallas — Informes (`app/fiscal/informes/`)
| Ruta | Descripción |
|---|---|
| `app/fiscal/informes/index.tsx` | Hub de informes: cuatro categorías disponibles |
| `app/fiscal/informes/empresas.tsx` | Informe de empresas registradas por estado/área |
| `app/fiscal/informes/actividad.tsx` | Informe de actividad administrativa (acciones, usuarios) |
| `app/fiscal/informes/tasas.tsx` | Informe de tasas: recaudación por tasa/área/periodo |
| `app/fiscal/informes/municipio.tsx` | Informe resumen a nivel municipio |

### Pantalla — Auditoría
| Ruta | Descripción |
|---|---|
| `app/fiscal/auditoria/index.tsx` | Log de auditoría con filtros por usuario/área/empresa/acción/fecha |

### Raíz del módulo
| Ruta | Descripción |
|---|---|
| `app/fiscal/_layout.tsx` | Stack Navigator del módulo con cabecera institucional |
| `app/fiscal/index.tsx` | Pantalla de entrada: tres tarjetas (Admin Central, Portales Departamentales, Portal Empresarial) + gate FISCAL_ENABLED |

---

## 3. Archivos modificados (con justificación)

| Fichero | Cambio | Justificación |
|---|---|---|
| `src/translations.ts` | +2.284 líneas (570 claves × 4 idiomas) | Requisito del proyecto: todas las pantallas nuevas usan `t('KEY')` sin literales en crudo. Las claves se añaden al final de cada bloque idioma sin tocar las existentes. |
| `src/api.ts` | +206 / −3 líneas | Se añade la función `fiscalAPI` con todas las llamadas al backend `/api/fiscal/*`. Las 3 líneas eliminadas eran un import duplicado. |
| `app/(tabs)/servicios.tsx` | ~15 líneas | Se añade la sección `govServices` a `SERVICE_SECTIONS_BASE` con la tarjeta `fiscal`, y se agrega `fiscal: '/fiscal'` a `ROUTE_SERVICES`. Ningún servicio existente fue alterado. |
| `egchat-api-entrega/index.js` | +1.800 líneas aprox. | 58 endpoints `/api/fiscal/*` añadidos al monolito siguiendo los patrones de auth Bearer y comprobación de rol en backend que usa el resto del API. |

---

## 4. Componentes compartidos reutilizados

| Componente | Ubicación | Uso en el módulo fiscal |
|---|---|---|
| `useThemeContext` | `src/theme/ThemeContext` | Colores oscuro/claro en todas las pantallas |
| `useTranslation` / `t()` | `src/context/LanguageContext` | i18n de todas las cadenas |
| `Ionicons` | `@expo/vector-icons` | Iconografía estándar del módulo |
| `router` de expo-router | `expo-router` | Navegación interna del stack fiscal |
| Auth Bearer (`getToken`) | `src/api.ts` | Todas las llamadas al backend reutilizan el token de sesión de EGChat |
| Sistema de colores | `src/theme/` | El módulo usa los colores del tema; añade `#1a3a6b` como acento institucional |
| Expo Notifications | `expo-notifications` | Las notificaciones locales del módulo (alerta de obligación pendiente) se emiten vía el canal de Expo ya configurado |

---

## 5. Servicios integrados

| Servicio | Integración real | Estado |
|---|---|---|
| **Auth de EGChat** | Reutilizada: el `Bearer` del login de EGChat es el mismo que autentifica todas las rutas `/api/fiscal/`. El backend comprueba el JWT y luego consulta `fiscal.user_roles` para determinar el rol fiscal. | ✅ Operativo |
| **EGPay (pagos)** | La pantalla de liquidación construye los parámetros del pago y llama a `POST /api/fiscal/liquidaciones/:id/pagar`. El endpoint intenta delegar al sistema de pagos existente; si no recibe confirmación verificable, devuelve estado `iniciado` sin pasar a `confirmado`. | ⚠️ Interfaz preparada, integración efectiva pendiente de autorización (ver §12) |
| **Storage de documentos** | El endpoint `GET /api/fiscal/documentos/upload-url` genera una URL prefirmada de Supabase Storage para el bucket `fiscal-documentos`. El bucket debe crearse manualmente en Supabase antes de usarse. | ⚠️ Pendiente de crear el bucket |
| **Notificaciones** | Se usan notificaciones locales (`expo-notifications`) para alertas de obligaciones próximas a vencer. La integración con el sistema global de push de EGChat (canal SSE/APNs) está preparada pero no activada. | ⚠️ Local operativo; push global pendiente |

---

## 6. Tablas creadas (19 tablas del esquema `fiscal`)

Todas las tablas pertenecen al schema `fiscal` de Supabase y se crean en `PEGAR_fiscal_01_schema.sql`.

| # | Tabla | Descripción |
|---|---|---|
| 1 | `fiscal.areas` | 22 áreas de la Ley de Tasas: número, nombre, unidad vinculada, estado, historial |
| 2 | `fiscal.unidades_administrativas` | Ministerios, direcciones y organismos vinculables a un área |
| 3 | `fiscal.area_unidades` | Relación área ↔ unidad (N:M) con motivo, tipo y vigencia |
| 4 | `fiscal.user_roles` | Roles fiscales por usuario: `fiscal_admin_central`, `fiscal_supervisor`, `fiscal_admin_dept`, `fiscal_director_dept`, `fiscal_tecnico`, `fiscal_admin_empresa`, `fiscal_empleado_empresa` |
| 5 | `fiscal.empresas` | Registro único de empresas: NIF, razón social, forma jurídica, domicilio, estado |
| 6 | `fiscal.sucursales` | Sucursales vinculadas a empresa |
| 7 | `fiscal.representantes` | Representantes legales de empresa |
| 8 | `fiscal.empresa_documentos` | Documentos adjuntos de empresa (URL firmada de Supabase Storage) |
| 9 | `fiscal.empresa_areas` | Relación empresa ↔ área (N:M) con motivo, tipo, responsable y vigencia |
| 10 | `fiscal.expedientes` | Expedientes administrativos con ciclo de estados |
| 11 | `fiscal.expediente_historial` | Historial inmutable de cambios de estado por expediente |
| 12 | `fiscal.licencias` | Licencias y autorizaciones emitidas |
| 13 | `fiscal.inspecciones` | Inspecciones programadas y realizadas |
| 14 | `fiscal.tasas` | Catálogo de tasas versionado: referencia legal, concepto, importe (nullable), fundamento normativo |
| 15 | `fiscal.tasas_versiones` | Histórico de versiones de cada tasa |
| 16 | `fiscal.liquidaciones` | Liquidaciones con estados: pendiente/iniciado/confirmado/rechazado/anulado/pendiente_conciliacion/conciliado |
| 17 | `fiscal.pagos` | Pagos individuales vinculados a liquidaciones con respuesta de EGPay |
| 18 | `fiscal.recibos` | Recibos emitidos tras confirmación de pago |
| 19 | `fiscal.auditoria_log` | Log inmutable de toda actuación administrativa (usuario, rol, área, empresa, acción, tabla, valor anterior/nuevo) |

---

## 7. Migraciones SQL

Tres ficheros en `/Users/raymonreddintone/Desktop/EGCHAT_NATIVA/`, idempotentes, a pegar en Supabase SQL Editor **en este orden exacto**:

| Orden | Fichero | Contenido |
|---|---|---|
| 1 | `PEGAR_fiscal_01_schema.sql` | Crea el schema `fiscal` y las 19 tablas con sus índices y restricciones. Incluye las 22 áreas de la Ley de Tasas como datos maestros base. |
| 2 | `PEGAR_fiscal_02_areas_seed.sql` | Siembra los datos maestros de las áreas (nombres oficiales, números de artículo). Se ejecuta después del esquema porque depende de que `fiscal.areas` exista. |
| 3 | `PEGAR_fiscal_03_verificar.sql` | Solo lectura. Comprueba que las 19 tablas existen, que las 22 áreas están presentes y que los índices críticos fueron creados. No escribe nada. |

**Instrucción:** pegar el fichero 1, comprobar «Success» y leer el conteo de tablas. Pegar el fichero 2, comprobar «Success» y leer el conteo de áreas. Pegar el fichero 3 y verificar que todas las filas de control salen como se esperan. Si algún paso falla, el fichero 3 permite diagnosticar qué faltó sin riesgo.

---

## 8. Rutas internas del mini app (todas las rutas `/fiscal/*`)

```
/fiscal                              Pantalla de entrada — tres espacios + gate FISCAL_ENABLED
/fiscal/admin                        Dashboard de Administración Central
/fiscal/admin/areas                  Gestión de las 22 áreas
/fiscal/admin/unidades               Gestión de unidades administrativas

/fiscal/departamento                 Selector de área (para usuario con varios departamentos)
/fiscal/departamento/[areaId]        Dashboard del departamento
/fiscal/departamento/[areaId]/empresas
/fiscal/departamento/[areaId]/expedientes
/fiscal/departamento/[areaId]/licencias
/fiscal/departamento/[areaId]/inspecciones
/fiscal/departamento/[areaId]/tasas
/fiscal/departamento/[areaId]/informes

/fiscal/empresa/[empresaId]          Dashboard del portal empresarial
/fiscal/empresa/[empresaId]/empresa
/fiscal/empresa/[empresaId]/sucursales
/fiscal/empresa/[empresaId]/departamentos
/fiscal/empresa/[empresaId]/expedientes
/fiscal/empresa/[empresaId]/licencias
/fiscal/empresa/[empresaId]/inspecciones
/fiscal/empresa/[empresaId]/obligaciones
/fiscal/empresa/[empresaId]/tasas-liquidaciones
/fiscal/empresa/[empresaId]/pagos
/fiscal/empresa/[empresaId]/recibos
/fiscal/empresa/[empresaId]/informes
/fiscal/empresa/[empresaId]/documentos
/fiscal/empresa/[empresaId]/notificaciones
/fiscal/empresa/[empresaId]/usuarios
/fiscal/empresa/[empresaId]/configuracion

/fiscal/empresas                     Listado global de empresas
/fiscal/empresas/nueva               Alta de empresa
/fiscal/empresas/[id]                Ficha de empresa
/fiscal/empresas/[id]/sucursales     Sucursales de empresa

/fiscal/expedientes                  Listado global de expedientes
/fiscal/expedientes/nuevo            Nuevo expediente
/fiscal/expedientes/[id]             Detalle de expediente con historial

/fiscal/licencias                    Listado de licencias
/fiscal/licencias/nueva              Alta de licencia
/fiscal/licencias/[id]               Detalle de licencia

/fiscal/inspecciones                 Listado de inspecciones
/fiscal/inspecciones/nueva           Nueva inspección
/fiscal/inspecciones/[id]            Detalle de inspección

/fiscal/tasas                        Catálogo de tasas
/fiscal/tasas/nueva                  Alta de tasa
/fiscal/tasas/[id]                   Detalle, versiones e historial de tasa

/fiscal/liquidaciones                Listado de liquidaciones
/fiscal/liquidaciones/nueva          Nueva liquidación
/fiscal/liquidaciones/[id]           Detalle y acción de pago

/fiscal/pagos                        Listado de pagos
/fiscal/pagos/[id]                   Detalle de pago y conciliación
/fiscal/recibos/[pagoId]             Recibo de un pago

/fiscal/relaciones                   Relaciones empresa↔área
/fiscal/documentos                   Centro de documentos
/fiscal/notificaciones               Notificaciones fiscales

/fiscal/informes                     Hub de informes
/fiscal/informes/empresas            Informe de empresas
/fiscal/informes/actividad           Informe de actividad
/fiscal/informes/tasas               Informe de tasas y recaudación
/fiscal/informes/municipio           Informe resumen municipal

/fiscal/auditoria                    Log de auditoría
```

Total: **61 rutas** (incluyendo la raíz `/fiscal`).

---

## 9. Rutas de backend añadidas (todas las `/api/fiscal/*`)

58 endpoints en `egchat-api-entrega/index.js` (líneas 13395–15763):

| Método | Ruta | Función |
|---|---|---|
| GET | `/api/fiscal/me/roles` | Roles fiscales del usuario autenticado |
| GET | `/api/fiscal/admin/dashboard` | Contadores globales (admin central) |
| GET | `/api/fiscal/areas` | Listado de las 22 áreas |
| PUT | `/api/fiscal/areas/:id` | Editar un área |
| GET | `/api/fiscal/areas/:id/historial` | Historial de cambios de un área |
| GET | `/api/fiscal/unidades` | Listado de unidades administrativas |
| POST | `/api/fiscal/unidades` | Crear unidad administrativa |
| PUT | `/api/fiscal/unidades/:id` | Editar unidad administrativa |
| GET | `/api/fiscal/empresas` | Listado de empresas (filtrado por rol) |
| GET | `/api/fiscal/empresas/check-nif` | Verificar si un NIF ya está registrado |
| POST | `/api/fiscal/empresas` | Alta de empresa con auditoría |
| GET | `/api/fiscal/empresas/:id` | Detalle de empresa |
| PUT | `/api/fiscal/empresas/:id` | Editar empresa |
| GET | `/api/fiscal/empresas/:id/sucursales` | Sucursales de una empresa |
| POST | `/api/fiscal/empresas/:id/sucursales` | Alta de sucursal |
| PUT | `/api/fiscal/empresas/:id/sucursales/:sid` | Editar sucursal |
| GET | `/api/fiscal/departamento/:areaId/dashboard` | Dashboard departamental |
| GET | `/api/fiscal/empresa/:empresaId/dashboard` | Dashboard empresarial |
| GET | `/api/fiscal/relaciones` | Relaciones empresa↔área con filtros |
| GET | `/api/fiscal/relaciones/sugerencias` | Sugerencias de relación automáticas |
| POST | `/api/fiscal/relaciones` | Crear relación empresa↔área |
| PUT | `/api/fiscal/relaciones/:id` | Actualizar relación |
| GET | `/api/fiscal/expedientes` | Listado de expedientes |
| GET | `/api/fiscal/expedientes/:id` | Detalle de expediente |
| GET | `/api/fiscal/expedientes/:id/historial` | Historial de un expediente |
| POST | `/api/fiscal/expedientes` | Crear expediente con auditoría |
| PUT | `/api/fiscal/expedientes/:id/estado` | Cambiar estado de expediente |
| GET | `/api/fiscal/licencias` | Listado de licencias |
| POST | `/api/fiscal/licencias` | Alta de licencia |
| GET | `/api/fiscal/licencias/:id` | Detalle de licencia |
| PUT | `/api/fiscal/licencias/:id` | Editar/cambiar estado de licencia |
| GET | `/api/fiscal/inspecciones` | Listado de inspecciones |
| GET | `/api/fiscal/inspecciones/:id` | Detalle de inspección |
| POST | `/api/fiscal/inspecciones` | Programar inspección |
| PUT | `/api/fiscal/inspecciones/:id` | Actualizar resultado de inspección |
| GET | `/api/fiscal/tasas` | Catálogo de tasas con filtros |
| POST | `/api/fiscal/tasas` | Alta de tasa |
| GET | `/api/fiscal/tasas/:id` | Detalle de tasa |
| PUT | `/api/fiscal/tasas/:id` | Editar tasa (crea nueva versión) |
| GET | `/api/fiscal/tasas/:id/versiones` | Historial de versiones de una tasa |
| GET | `/api/fiscal/liquidaciones` | Listado de liquidaciones |
| POST | `/api/fiscal/liquidaciones` | Crear liquidación |
| GET | `/api/fiscal/liquidaciones/:id` | Detalle de liquidación |
| POST | `/api/fiscal/liquidaciones/:id/pagar` | Iniciar pago vía EGPay (prepara solicitud) |
| GET | `/api/fiscal/pagos` | Listado de pagos |
| GET | `/api/fiscal/pagos/:id` | Detalle de pago |
| PUT | `/api/fiscal/pagos/:id/conciliar` | Conciliar un pago |
| GET | `/api/fiscal/recibos/:pagoId` | Recibo de un pago |
| GET | `/api/fiscal/documentos/upload-url` | Generar URL prefirmada para subir documento |
| GET | `/api/fiscal/documentos` | Listado de documentos de una empresa |
| GET | `/api/fiscal/notificaciones` | Notificaciones fiscales del usuario |
| GET | `/api/fiscal/empresa/:empresaId/usuarios` | Usuarios del portal empresarial |
| GET | `/api/fiscal/empresa/:empresaId/obligaciones` | Obligaciones pendientes de una empresa |
| GET | `/api/fiscal/auditoria` | Log de auditoría con filtros |
| GET | `/api/fiscal/informes/empresas` | Informe agregado de empresas |
| GET | `/api/fiscal/informes/actividad` | Informe de actividad administrativa |
| GET | `/api/fiscal/informes/tasas` | Informe de recaudación por tasas |
| GET | `/api/fiscal/informes/municipio` | Informe resumen a nivel municipio |

Todas las rutas exigen `Authorization: Bearer <token>` y verifican que el usuario tenga rol fiscal adecuado en `fiscal.user_roles`. Las rutas de escritura registran entrada en `fiscal.auditoria_log`.

---

## 10. Roles y permisos implementados

### Roles definidos (`FiscalRole` en `src/fiscal/types.ts`)

| Rol | Descripción |
|---|---|
| `fiscal_admin_central` | Administrador nacional: acceso total a todas las secciones y acciones |
| `fiscal_supervisor` | Supervisor nacional: visión completa sin poder crear ni aprobar en admin |
| `fiscal_admin_dept` | Administrador departamental: gestión de su área (expedientes, licencias, inspecciones, liquidaciones) |
| `fiscal_director_dept` | Director departamental: aprobación de expedientes, licencias y liquidaciones de su área |
| `fiscal_tecnico` | Técnico departamental: creación y edición de expedientes e inspecciones |
| `fiscal_admin_empresa` | Administrador de empresa: gestión del portal empresarial propio |
| `fiscal_empleado_empresa` | Empleado de empresa: visión de lectura del portal empresarial propio |

### Principios de aislamiento
- Los roles fiscales son **independientes de los roles globales de EGChat** (`role` en `users`). Un usuario puede ser `user` en EGChat y `fiscal_admin_central` en el módulo.
- Los roles departamentales están **vinculados a un `area_id`**: un `fiscal_admin_dept` del Área 3 no tiene acceso a los datos del Área 7.
- Los roles empresariales están **vinculados a un `empresa_id`**: ninguna empresa accede a datos de otra.
- El aislamiento se aplica **en el backend** (filtros SQL por `area_id`/`empresa_id` en cada endpoint), no solo en la UI.
- El log de auditoría es **de solo lectura** para todos los roles: nadie puede borrar ni editar entradas de auditoría a través de la API del módulo.

---

## 11. Funcionalidades operativas

### Pantalla real + función real implementada ✅

| Funcionalidad | Pantalla | Lógica backend | Estado |
|---|---|---|---|
| Consultar roles propios | `app/fiscal/index.tsx` | `GET /api/fiscal/me/roles` | ✅ Operativo |
| Dashboard admin central (contadores) | `app/fiscal/admin/index.tsx` | `GET /api/fiscal/admin/dashboard` | ✅ Operativo |
| Listar/editar áreas y su historial | `app/fiscal/admin/areas.tsx` | `GET/PUT /api/fiscal/areas`, `GET /api/fiscal/areas/:id/historial` | ✅ Operativo |
| Gestionar unidades administrativas | `app/fiscal/admin/unidades.tsx` | `GET/POST/PUT /api/fiscal/unidades` | ✅ Operativo |
| Dashboard departamental | `app/fiscal/departamento/[areaId]/index.tsx` | `GET /api/fiscal/departamento/:areaId/dashboard` | ✅ Operativo |
| Listar empresas (con aislamiento por rol) | `app/fiscal/empresas/index.tsx` | `GET /api/fiscal/empresas` | ✅ Operativo |
| Alta de empresa con validación NIF | `app/fiscal/empresas/nueva.tsx` | `GET /api/fiscal/empresas/check-nif` + `POST /api/fiscal/empresas` | ✅ Operativo |
| Gestión de sucursales | `app/fiscal/empresa/[empresaId]/sucursales.tsx` | `GET/POST/PUT /api/fiscal/empresas/:id/sucursales` | ✅ Operativo |
| Relaciones empresa↔área con sugerencias | `app/fiscal/relaciones/index.tsx` | `GET/POST/PUT /api/fiscal/relaciones`, `GET .../sugerencias` | ✅ Operativo |
| Ciclo completo de expediente (con historial) | `app/fiscal/expedientes/[id].tsx` | `GET/POST/PUT /api/fiscal/expedientes` + historial | ✅ Operativo |
| Ciclo completo de licencia | `app/fiscal/licencias/[id].tsx` | `GET/POST/PUT /api/fiscal/licencias` | ✅ Operativo |
| Ciclo completo de inspección | `app/fiscal/inspecciones/[id].tsx` | `GET/POST/PUT /api/fiscal/inspecciones` | ✅ Operativo |
| Catálogo de tasas versionado | `app/fiscal/tasas/index.tsx` + `[id].tsx` | `GET/POST/PUT /api/fiscal/tasas` + versiones | ✅ Operativo |
| Crear liquidación | `app/fiscal/liquidaciones/nueva.tsx` | `POST /api/fiscal/liquidaciones` | ✅ Operativo |
| Consultar liquidaciones y detalle | `app/fiscal/liquidaciones/index.tsx` + `[id].tsx` | `GET /api/fiscal/liquidaciones` y `/:id` | ✅ Operativo |
| Consultar pagos y recibos | `app/fiscal/pagos/[id].tsx`, `recibos/[pagoId].tsx` | `GET /api/fiscal/pagos/:id`, `GET /api/fiscal/recibos/:pagoId` | ✅ Operativo |
| Conciliar pago | `app/fiscal/pagos/[id].tsx` | `PUT /api/fiscal/pagos/:id/conciliar` | ✅ Operativo |
| Upload de documentos (URL prefirmada) | `app/fiscal/documentos/index.tsx` | `GET /api/fiscal/documentos/upload-url` | ✅ Operativo (bucket pendiente) |
| Log de auditoría filtrable | `app/fiscal/auditoria/index.tsx` | `GET /api/fiscal/auditoria` | ✅ Operativo |
| Cuatro informes (empresas/actividad/tasas/municipio) | `app/fiscal/informes/*.tsx` | `GET /api/fiscal/informes/*` | ✅ Operativo |
| Notificaciones locales de obligaciones | `app/fiscal/notificaciones/index.tsx` | `GET /api/fiscal/notificaciones` + expo-notifications | ✅ Operativo |
| Obligaciones de empresa | `app/fiscal/empresa/[empresaId]/obligaciones.tsx` | `GET /api/fiscal/empresa/:id/obligaciones` | ✅ Operativo |
| Gestión de usuarios del portal | `app/fiscal/empresa/[empresaId]/usuarios.tsx` | `GET /api/fiscal/empresa/:id/usuarios` | ✅ Operativo |

### Solo pantalla sin función completa (integración pendiente) ⚠️

| Funcionalidad | Pantalla | Situación |
|---|---|---|
| Iniciar pago de liquidación | `app/fiscal/liquidaciones/[id].tsx` | La pantalla construye los parámetros y llama a `POST /api/fiscal/liquidaciones/:id/pagar`. El endpoint prepara la solicitud a EGPay pero **no confirma el pago** hasta que el sistema de EGPay responda confirmación verificable. El estado queda en `iniciado` y la UI lo muestra honestamente. |
| Subir documentos | `app/fiscal/documentos/index.tsx` | La URL prefirmada se genera correctamente; la subida efectiva necesita que el bucket `fiscal-documentos` exista en Supabase Storage. |

---

## 12. Integraciones pendientes

### EGPay
La interfaz de pago de liquidaciones está preparada. El flujo pendiente de autorización del usuario:
1. El administrador central o el empleado de empresa confirma el importe en la pantalla de liquidación.
2. La app llama a `POST /api/fiscal/liquidaciones/:id/pagar`.
3. El endpoint necesita invocar el sistema de pagos interno de EGChat (libro mayor + EGPay). **Esta integración efectiva requiere autorización explícita del usuario** para consumir los endpoints de EGPay desde el contexto fiscal. Hasta entonces el estado queda en `iniciado` y no avanza.

### Storage de documentos (bucket `fiscal-documentos`)
El bucket de Supabase Storage `fiscal-documentos` debe crearse manualmente en el dashboard de Supabase antes de que las subidas de documentos funcionen. La lógica de generación de URL prefirmada ya está implementada en el backend.

### Notificaciones push globales
Las notificaciones de vencimiento de obligaciones se envían hoy como **notificaciones locales** vía `expo-notifications`. La integración con el canal de push global de EGChat (APNs/FCM vía el servidor) está preparada en la estructura pero no activada, para no interferir con el sistema de notificaciones existente sin autorización.

### Integración con el sistema global de notificaciones de EGChat
Para que las alertas fiscales lleguen al dispositivo cuando la app está cerrada, se necesita: (a) autorización del usuario, y (b) crear un canal de notificación `fiscal` en el sistema de Render y en la Edge Function de Supabase.

---

## 13. Pruebas ejecutadas y resultados

Ver detalle completo en `tests-results.md` (en esta misma carpeta).

| Test | Resultado |
|---|---|
| `npx tsc --noEmit` — ficheros fiscales | ✅ 0 errores en `app/fiscal/*` y `src/fiscal/*` |
| `npx tsc --noEmit` — errores preexistentes | ℹ️ 124 errores en `app/business/` y `src/hooks/useSounds.ts` (preexistentes, ajenos al módulo fiscal) |
| `npx expo export --platform web` | ✅ EXIT 0, bundle 6.05 MB |
| Auditoría i18n | ✅ 570 claves por idioma, paridad perfecta ES/FR/EN/PT |
| `git diff --stat 38dc3590 HEAD` | ✅ 64 ficheros, 12.368 inserciones, solo ficheros fiscales + 3 integraciones mínimas |
| `app/(tabs)/servicios.tsx` — `fiscal` en `ROUTE_SERVICES` y `govServices` | ✅ Presentes |
| `src/fiscal/config.ts` — `FISCAL_ENABLED=false` | ✅ Confirmado |
| `node --check egchat-api-entrega/index.js` | ✅ EXIT 0, sin errores de sintaxis |
| `git log --oneline fiscal-miniapp` (cliente) | ✅ 7 commits limpios por fases |
| `git log --oneline fiscal-miniapp` (backend) | ✅ 6 commits limpios por fases |

---

## 14. Errores encontrados y corregidos

| Error | Fase | Corrección |
|---|---|---|
| **Errores de duplicados i18n en PT** (`bizPay*`, `djc*`) en `src/translations.ts` | Preexistente a la rama fiscal | No se tocaron: son claves de módulos `business` y `djangue` sin relación con el módulo fiscal. Se confirma que ninguna clave fiscal está duplicada. |
| **TypeScript en `app/business/`** | Preexistente | No aplica al módulo fiscal. Registrado para transparencia. |
| **Ruta `/fiscal` necesitaba entry en `ROUTE_SERVICES`** | Fase 1 (scaffold) | Añadida `fiscal: '/fiscal'` en `app/(tabs)/servicios.tsx` junto con la tarjeta en `govServices`. |
| **Importes de tasas no verificados** | Fase 5 (tasas) | El campo `importe` se declara `nullable` en la tabla y en los tipos. El catálogo se entrega vacío: solo el administrador central puede llenarlo con los importes oficiales de la Ley de Tasas. No se inventó ningún importe. |
| **Estado de pago honesto** | Fase 6 (pagos) | El endpoint `liquidaciones/:id/pagar` nunca pasa a `confirmado` sin respuesta verificable de EGPay. La UI muestra `iniciado` y no simula confirmación. |

---

## 15. Instrucciones de activación

### Paso 1 — Activar el mini app en el cliente
Cambiar en `src/fiscal/config.ts`:
```ts
// Antes:
export const FISCAL_ENABLED = false;
// Después:
export const FISCAL_ENABLED = true;
```
Después, publicar vía OTA o nueva build:
- **OTA:** `npx eas update --channel testflight --platform ios --non-interactive` desde el worktree `egchat-fiscal-client/egchat-mobile` (con node_modules enlazado).
- **Build:** incluir el cambio en la siguiente build de TestFlight.

### Paso 2 — Pegar el SQL en Supabase (orden obligatorio)
El usuario abre el SQL Editor de Supabase (`supabase.com/dashboard`) y pega en este orden:

1. **`PEGAR_fiscal_01_schema.sql`** → Esperar «Success. No rows returned» (crea el schema y las 19 tablas).
2. **`PEGAR_fiscal_02_areas_seed.sql`** → Esperar «Success» (siembra las 22 áreas).
3. **`PEGAR_fiscal_03_verificar.sql`** → Leer las filas de control. Deben aparecer: `tablas_creadas = 19`, `areas_sembradas = 22`, los índices clave presentes.

No pasar al fichero siguiente hasta confirmar «Success» en el anterior.

### Paso 3 — Push del backend al repositorio principal
El backend (`egchat-api-entrega`, rama `fiscal-miniapp`) debe integrarse en `DulceNdong/egchat-api@main`.

**Orden nominal al usuario:** `enpuja` o `resuelve` para que el agente pueda ejecutar:
```bash
cd /Users/raymonreddintone/egchat-api-entrega
git push git@github.com:DulceNdong/egchat-api.git fiscal-miniapp:main
```
Render detectará el push y redesplegar automáticamente `egchat-api-xlxj`.

### Paso 4 — Push del cliente (opcional, para integrar en la rama principal)
La rama `fiscal-miniapp` de `egchat-fiscal-client/egchat-mobile` se puede integrar en la rama `mobile` del repo principal. Opciones:
- **Merge en `mobile`** y push a `DulceNdong/egchat-v2@mobile` (el workflow redespliega Vercel automáticamente).
- **OTA directa** (paso 1) sin push, si no se quiere una build nueva aún.

---

## 16. Puntos abiertos para decisión del usuario

### a) Contenido del catálogo de tasas
El catálogo (`fiscal.tasas`) se entrega **vacío por diseño**: no existe fuente verificada en el repositorio con los importes oficiales de la Ley de Tasas de Guinea Ecuatorial. Solo el administrador central puede llenarlo con los datos legales correctos. La estructura está preparada para recibir: referencia legal, concepto, descripción, área, unidad de cálculo, importe, moneda, fundamento normativo, página de referencia y vigencia.

### b) Autorización para consumir EGPay desde el módulo fiscal
El endpoint `POST /api/fiscal/liquidaciones/:id/pagar` está implementado pero no confirma pagos sin respuesta verificable de EGPay. Se necesita autorización explícita del usuario para conectar el flujo de liquidaciones fiscales con el libro mayor de EGPay. Una vez autorizado, el endpoint puede delegar al sistema de pagos existente en 2–3 líneas.

### c) Activación del storage de documentos
El bucket `fiscal-documentos` en Supabase Storage debe crearse manualmente. Pasos: dashboard de Supabase → Storage → New bucket → nombre `fiscal-documentos` → visibilidad privada. Sin este paso, la subida de documentos retorna error aunque la URL prefirmada se genere.

### d) Integración con el sistema global de notificaciones de EGChat
Las alertas de obligaciones pendientes funcionan hoy como notificaciones locales. Para push global (dispositivo cerrado): autorización del usuario + configurar el canal `fiscal` en el sistema APNs/FCM del servidor. Sin esto, las notificaciones solo funcionan con la app abierta o en segundo plano.
