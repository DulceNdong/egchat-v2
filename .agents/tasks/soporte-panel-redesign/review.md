# Rediseño del panel de soporte + ruta `GET /api/admin/users/:userId`

El panel de soporte de `admin-panel/index.html` se reescribe entero: pasa de la vista mínima de filas con UUIDs crudos a un layout con sidebar, cabecera en gradiente #00c9a7→#0066ff, tarjetas de estadísticas, filas expandibles con avatar, nombre y teléfono de las dos partes, badges de estado y búsqueda/filtro sobre el estado renderizado. El backend añade `GET /api/admin/users/:userId` protegida por `x-admin-key` que devuelve exactamente `id, full_name, phone, avatar_url, role, online_status`, y añade `PATCH` a los métodos CORS que faltaba. La autenticación del panel no cambia: usuario `soporte-tecnico` / `soporte2026` (hashes SHA-256 verificados en cliente) y la `x-admin-key` guardada en `localStorage`.

**Ojo con:** el panel vive en producción contra un API que aún no tiene la ruta nueva; hasta desplegar, cada usuario se cachea como «no disponible» durante toda la sesión, y esa caché no reintenta.

**Veredicto**: APROBADO

## Vista general

La ruta de usuario es una adición quirúrgica: 18 líneas en el diff de `index.js`, colocada entre `GET /api/admin/reports` y `PATCH /api/admin/reports/:reportId`, usando el mismo guard `isAdminKeyValid` (comparación en tiempo constante contra `ADMIN_RESET_KEY`) que todas las rutas admin existentes. No registra conflictos de orden: la única ruta que comparte prefijo, `POST /api/admin/users/update-version` (línea 424), difiere en método, y Express no casa segmentos extra con `:userId`.

En el panel, el diseño de datos es correcto para el problema real del usuario («no sé qué usuario tiene el problema»): al cargar reportes se hace una pasada de precarga que pide los datos de reportado y reportante con un cache por id y deduplicación de peticiones en vuelo. La caché, sin embargo, es de un solo sentido: un fallo (404, red, o la ruta ausente antes del deploy) queda congelado hasta cerrar sesión.

El mapeo de estados se hace en `estadoDe()`, que normaliza a `open` cualquier valor desconocido y pinta «Pendiente» — el requisito open→pendiente está cubierto, y los botones de acción deshabilitan el estado actual.

La seguridad del panel sigue siendo una capa fina: el login usuario/contraseña es una comprobación de hash en JS del cliente (teatro de acceso local), y el secreto real es la `x-admin-key`, que se guarda en `localStorage` ofuscada en base64 y viaja en cada fetch. Es el diseño que la tarea pedía conservar, pero conviene tenerlo presente.

<details>
<summary>Problemas (4)</summary>

1. **Caché de fallo permanente** — un 404 o un fallo de red al pedir un usuario se cachea con `_falla: true` para toda la sesión; hasta que el API se despliegue, el panel en producción mostrará «Usuario no disponible» en todas las celdas y no reintenta. No cachear el fallo (o solo el 404) o expirarlo.
2. **UUID sin validar en `:userId`** — un id malformado llega a PostgREST, que responde 400 y el catch lo convierte en 500 «No se pudo cargar el usuario». Validar formato UUID en la ruta y devolver 400.
3. **Sin rate limiter en la ruta nueva** — igual que las demás admin, pero `GET /api/admin/users/:userId` permite enumerar usuarios uno a uno a quien tenga la clave. Añadir un limiter suave.
4. **`?key=` aceptado como alternativa a la cabecera** — la clave viaja entonces en la URL (logs, historial). El panel no lo usa; considerar quitar el query param de la ruta nueva.

</details>

<details>
<summary>Detalles</summary>

### Ruta de usuario: guard, forma de la respuesta y convivencia

`GET /api/admin/users/:userId` (index.js:10539) reusa `isAdminKeyValid`, que sin `ADMIN_RESET_KEY` en el entorno cierra la ruta con 403 para todos — fail-closed, coherente con el resto. Devuelve las siete columnas pedidas vía `.maybeSingle()` y 404 cuando la fila no existe, exactamente como especifica la tarea. El selector no puede filtrar más de lo que pide, y `role`/`online_status` viajan al panel tal cual. El diff añade además `PATCH` a `methods` de CORS; sin eso, el botón «Marcar en revisión» habría fallado en el preflight — el hueco existía desde que se escribió `PATCH /api/admin/reports/:reportId` y nunca se había ejercitado porque la vista anterior no cambiaba estados.

El único matiz de forma: `userId` entra sin validación. `.eq('id', 'abc')` hace que PostgREST responda 400 y el catch lo degrade a 500. No es explotable (el guard de clave va antes), pero es una respuesta engañosa para quien depure el panel.

### Panel: carga, caché y el problema del despliegue en dos tiempos

`precargarUsuarios()` colecciona los ids de ambas partes y llama a `usuarioCache(id)`, que deduplica con un mapa de promesas en vuelo y cachea el resultado por id en la sesión. Cada resolución re-renderiza la tabla, así que los nombres van apareciendo a medida que llegan. Bien para el caso normal; el problema es el orden de despliegue que la propia implementación documenta: el panel estático es visible ya, la ruta no. En esa ventana, cada fetch devuelve el 404 de Express (HTML), `r.ok` es falso, y el usuario queda cacheado como `{_falla:true}` — «Usuario no disponible» en pantalla durante toda la sesión, aunque el API se despliegue a los cinco minutos. Después del deploy hay que cerrar sesión y reentrar (o recargar con la clave en localStorage, que también reabre la sesión) para que la caché se limpie. Cacheado de errores transitorios de red: mismo efecto.

### Renderizado: estados, búsqueda y filtro

`estadoDe()` normaliza el status a las cuatro claves conocidas con `open` por defecto, y `ESTADOS` mapea open→«Pendiente», reviewing→«En revisión», resolved→«Resuelto», dismissed→«Descartado», cada uno con su badge y color suave. Los botones de acción del detalle deshabilitan el estado actual y `cambiarEstado` hace el `PATCH` con la cabecera y luego recarga — coherente con el backend, que solo acepta `reviewing/resolved/dismissed` (no se puede volver a «Pendiente», decisión preexistente del API, no del panel).

La búsqueda (`filaCoincide`) filtra sobre el estado ya renderizado: motivo, detalles, nombre y teléfono de ambos usuarios, insensible a mayúsculas, combinado con el filtro por estado. Coincide con lo pedido. Un matiz menor: mientras los usuarios no han cargado, `nombreDe` devuelve «Cargando…», así que una búsqueda por nombre hecha en el primer segundo puede no ver resultados hasta que lleguen los fetches; en cuanto llega uno, se re-renderiza y aparece. No es un defecto funcional.

### Presentación de usuario: avatar, iniciales y escape

`avatarHTML` pinta un `<img>` cuando hay `avatar_url` y, si la imagen falla, el `onerror` sustituye el nodo por `avatarFallback` (iniciales sobre un color derivado del id). Toda interpolación de datos pasa por `esc()`, incluida la URL del avatar, el nombre, el teléfono y los detalles del reporte; revisé los puntos de inyección (`innerHTML` en filas, detalle, tarjetas y estadísticas) y no encontré uno sin escapar. Las iniciales toman primera y última palabra del nombre, o las dos primeras letras si solo hay una; el color viene de un hash del id sobre una paleta fija, lo que da estabilidad visual entre renders.

### Autenticación del panel y almacenamiento de la clave

El login valida usuario y contraseña con SHA-256 puro en JS contra dos hashes embebidos, y exige la `x-admin-key` aparte, que se guarda en `localStorage` (base64, no cifrado). El servidor de verdad no conoce el usuario «soporte-tecnico»: es un control de acceso local; cualquier persona con el HTML puede ver los hashes, y la contraseña real solo está protegida por la imposibilidad práctica de invertir SHA-256. El secreto operativo es la clave admin, y ahí está el modelo: quien la tenga entra, quien no, no. Cumple el requisito de «credenciales intactas», pero cualquier endurecimiento futuro (por ejemplo, un endpoint de login de soporte en el API) tendría que empezar por no depender de un hash en cliente. Detalle menor: al arrancar con sesión previa, `iniciarSesion` abre el panel directamente y el prefill del campo `adminKey` al final del script queda en código muerto (el login ya está oculto).

### Sintaxis y autocontención

`node --check` sobre `index.js` pasa; el `<script>` del panel se extrajo y verificó igual, y la ejecución en VM con stubs de DOM/localStorage terminó sin errores (registrado en la nota de implementación; no re-ejecutado aquí). El HTML no referencia ningún recurso externo: estilos y script inline, sin framework ni `node_modules`, desplegable como fichero estático único. La carpeta `admin-panel/` contiene solo `index.html`, `vercel.json` y `package.json`, ninguno necesario para servir el panel.

### No probado

Nada de esto se probó contra el API desplegado con la ruta viva (no existe aún), ni hay prueba visual del panel en el navegador del usuario con usuarios reales cargados. La interacción completa —login, expandir fila, cambiar estado a «En revisión» y verlo persistir tras recargar— queda pendiente del despliegue.

</details>

<details>
<summary>Archivos</summary>

- `egchat-api-entrega/index.js` — +`GET /api/admin/users/:userId` con guard `x-admin-key`, y `PATCH` añadido a los métodos CORS.
- `egchat-mobile-work/admin-panel/index.html` — reescritura completa del panel (login + layout con sidebar/gradiente, tabla expandible, caché de usuarios, búsqueda y filtros).

Diff completo: `git diff index.js` en `egchat-api-entrega` (sin commitear).
</details>
