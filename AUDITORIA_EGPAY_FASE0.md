# FASE 0 — Auditoría técnica del monedero EGPay

Fecha: 2026-11-02 · Alcance: `egchat-api` (backend en Render), base de datos Supabase en
producción, app móvil rama `mobile`, `kyc-dashboard`.
Método: lectura de código con referencia a línea y sondeo **de solo lectura** de la base de
datos real. No se ha modificado código, tablas, saldos, credenciales ni datos de producción.

Etiquetas usadas: **[REAL]** funciona con un proveedor externo · **[PARCIAL]** termina pero
sin garantía · **[SIMULADO]** el resultado lo decide nuestro propio código · **[MUERTO]** sin
ruta ni consumidor · **[CRÍTICO]** puede crear o destruir dinero.

---

## 1. Radiografía de lo que hay hoy (datos de producción, medidos hoy)

| Elemento | Medido en producción | Lectura |
|---|---|---|
| Usuarios | 35 | beta cerrada, no mercado |
| Monederos (`wallets`) | 35, todos con saldo ≠ 0 | se sembraron a mano |
| Suma de saldos | **6.951.962,67 XAF** | |
| Asientos (`transactions`) | 54 | |
| Neto teórico de los asientos | 1.361.050,00 XAF | |
| **Diferencia sin asiento que la respalde** | **5.590.912,67 XAF (80,4 %)** | no hay libro mayor |
| Último movimiento | 2026-10-13 | 3 semanas sin actividad |
| Pasarela de pagos (`payment_transactions`) | **0 filas** | nunca se usó |
| Códigos de recarga | 9 creados (1.805.100 XAF), 2 canjeados | único canal de ingreso trazable |
| Tontinas (`djangue_*`) | 22 grupos, 22 monederos, 24 socios | módulo vivo con saldo propio |
| Cuentas de administración (`admin_users`) | 5 | |
| Tabla `payment_requests` | no existe | módulo en rama sin desplegar |

Asientos por tipo y estado: `transfer_sent/completed` 19 (−3.975), `transfer_received/completed`
18 (+4.075), `hold/completed` 9 (−3.175), `mobile_recharge/completed` 3 (+3.000),
`deposit/completed` 3 (+1.350.000), `hold/cancelled` 2 (−20).

Dos hechos que se desprenden y mandan todo el informe:

1. **El 80 % del dinero de los monederos no proviene de ningún asiento.** El saldo es un campo
   editable, no una cifra derivada. Mientras esto sea así, ninguna cifra del panel financiero
   (ni la tuya) es auditable.
2. **Los envíos y recibos P2P no cuadran entre sí**: 19 envíos suman −3.975 y 18 recibos suman
   +4.075, con 100 XAF de más en el lado receptor. En un sistema de dinero, 100 XAF de
   desaje no es redondeo: es creación de dinero.

---

## 2. Qué funciona de verdad

| Función | Dónde | Veredicto |
|---|---|---|
| Crear monedero al registrarse | `egchat-api/index.js:549` | **[REAL]** (alta de usuario) |
| Leer saldo y últimos movimientos | `index.js:3320-3345` | **[REAL]** |
| Transferencia entre usuarios con aceptación (pending → accept/cancel, 72 h) | `index.js:2537, 2683, 2752, 2808` | **[REAL]** entre usuarios nuestros; con control optimista de saldo y reclamación atómica |
| Canje de código de recarga prepagado | `index.js:2833-2876` | **[REAL]** para un código que alguien haya creado antes; es el único ingreso con reclamo atómico y reversión si falla el abono |
| PIN de pago y límites diarios | `index.js:2496-2521` (`WALLET_LIMITS` 2465) | **[PARCIAL]** límite calculado sobre asientos ya `completed`, no sobre lo pendiente |
| Tontina (`djangue`) aportaciones y pagos | `djangueRoutes.js`, tablas `djangue_*` | **[REAL]** dentro de la app, con saldo propio separado de `wallets` |
| KYC con estados, límite de envíos y paneles | `index.js:8569-8859`, tabla `kyc_verifications`, `kyc-dashboard/` | **[REAL]** y reutilizable tal cual |

## 3. Qué está simulado, incompleto o roto

**[CRÍTICO] Reversión de autopago.** `POST /api/wallet/reverse/:txId` (`index.js:3387`) solo
exige `auth`, es decir la propia cuenta. Revierte `withdraw`, `transfer_sent`, `payment` y
`payment_capture`, devuelve el importe al saldo y marca el asiento `reversed`. No hay
aprobación de administrador, ni ventana temporal, ni comprobación de que el receptor ya cobró.
Cualquiera con sesión puede enviar una transferencia, revertirla y quedarse con el dinero del
destinatario ya pagado. Es la puerta de creación de dinero más directa del sistema.

**[CRÍTICO] Sin libro mayor.** `transactions` guarda una sola pata (`user_id`, `amount`, `type`,
`status`), sin cuentas, sin contrapartida débito/crédito y sin restricción única. No existe
función que compruebe `sum(wallets.balance) == sum(asientos)` ni job de conciliación. Por eso
los 5.590.912,67 XAF del apartado 1 son invisibles para el sistema.

**[CRÍTICO] El libro mayor es borrable.** `POST /api/admin/reset-all` (`index.js:369`) hace
`truncate` de `transactions`, `users`, `chats`, `messages`… con una cabecera `x-admin-key`.
Un historial financiero que un `curl` puede vaciar no sirve como prueba ante un supervisor.

**[PARCIAL] Tres escritores de saldo sin control de concurrencia.** Junto a `debitWallet`
(`index.js:2406`) y `creditWallet` (`:2423`), que sí reintentan y comparan el saldo anterior,
hay tres rutas que hacen leer-modificar-escribir sin protección: `hold/:id/capture`
(`:3358`), `reverse/:txId` (`:3398`) y `debitWalletWithTx` (`:4519`, usada por servicios y
recargas). Dos peticiones simultáneas generan dos gastos del mismo dinero.

**[SIMULADO] El `hold` no reserva nada.** `POST /api/wallet/hold` (`:3346`) inserta un asiento
`pending` pero **no descuenta ni bloquea saldo**. La pantalla resta los holds pendientes para
mostrar "saldo disponible", pero `debitWallet` los ignora. Es un adorno: no sirve ni para
pagos de comercio ni para la futura autoroffline.

**[SIMULADO] Depósitos y retiradas.** `POST /api/wallet/deposit` (`:2295`) y `/withdraw`
(`:2326`) acreditaban y descontaban y escribían `status: 'completed'` en el mismo instante de
la petición, sin proveedor ni revisor. Existe un módulo que corrige esto
(`egchat-api/pagosRoutes.js`, rama `fase1-dinero`, probado), pero **no está montado ni la tabla
existe en producción**.

**[SIMULADO] Pasarela.** `payment_transactions` tiene 0 filas y el flujo de intentos
(`index.js:2913+`) se resuelve a sí mismo en sandbox; `WALLET_MODE=live` devuelve 501.
Ninguna entidad externa ha confirmado nunca un pago.

**[SIMULADO] Apuestas y casino.** `app/apuestas.tsx` sorteaba el resultado con `Math.random()`
en el teléfono y mutaba el saldo en pantalla. Corregido en la rama `mobile` (commit `23494cfc`)
para que el saldo solo refleje el servidor y aparezca el aviso MODO DEMO; sigue sin ejecutar.

**[PARCIAL] Columnas de cumplimiento creadas y abandonadas.** En producción `transactions`
tiene `flagged`, `flag_reason`, `flag_type`, `flagged_at`, `flagged_by`, `aml_reviewed`,
`aml_reviewed_by`, `aml_reviewed_at`, `aml_notes`, `currency` y `p2p_type`. Ninguna se escribe
desde el código: hay esquema de lucha contra el blanqueo sin lógica de lucha contra el
blanqueo. Es el ejemplo más claro de que la base ha crecido por delante del backend.

**[MUERTO] Duplicado de ruta.** `POST /api/admin/reset-password` está definido en `:404` y
otra vez en `:4471`; Express ejecuta la primera, así que la segunda versión nunca corre.

**[PARCIAL] Sin multimoneda.** `WALLET_CURRENCY = 'XAF'` (`index.js:2464`) y 584 literales
`XAF` en la app. La columna `currency` existe, pero no hay conversión, redondeo por divisa ni
tabla de tipos.

**[MUERTO] Pagos sin conexión.** `src/hooks/useOfflineQueue.ts` encola **mensajes de chat**
(clave `egchat_offline_queue_v1`). No existe cola de pagos, ni tokens de un solo uso, ni firma,
ni contador, ni caducidad, ni sincronización diferida de operaciones financieras.

**[MUERTO] Canales sin smartphone.** No hay una línea de USSD, SMS de operación, IVR ni
integración con operador. El menú USSD existe solo como texto simulado en el flujo sandbox
(`SANDBOX_USSD` `index.js:2887`).

---

## 4. Mapa de arquitectura actual

```
teléfono (Expo/RN, rama mobile)
  ├─ app/(tabs)/monedero.tsx · apuestas.tsx · djangue-*.tsx · ajustes/security.tsx
  ├─ src/api.ts  ── HTTPS ──►  egchat-api (Render, Express monolítico 8.862 líneas)
  │                              ├─ index.js ── auth(JWT) ─ walletLimiter ─ requireAdmin
  │                              │    ├─ wallets.balance  ← 4 escritores, 2 sin bloqueo
  │                              │    ├─ transactions    ← 1 pata, sin UNIQUE, reset-ejecutable
  │                              │    ├─ recharge_codes  ← reclamo atómico [único camino serio]
  │                              │    ├─ payment_transactions ← sandbox, 0 filas
  │                              │    ├─ /api/kyc/*  /admin/kyc/*  → kyc_verifications
  │                              │    └─ djangueRoutes → djangue_wallets (saldo paralelo)
  │                              ├─ websocket.js / SSE (notificaciones de dinero)
  │                              └─ adminRoutes.js → base **Neon aparte** (tablas admin_*)
  ├─ Supabase directo desde la app (storage historias/avatares, call_signals)
  └─ kyc-dashboard/ (app web propia)

Capa que falta en el dibujo: ningún adaptador bancario, ningún conmutador regional
(GIMACPAY), ningún gateway USSD/SMS, ningún libro mayor, ningún servicio de conciliación.
```

Dos bases de datos para un mismo negocio (Supabase y Neon en `adminRoutes.js:12`, con cadena
de conexión hardcodeada) es deuda estructural: cualquier auditoría financiera exige una sola
fuente de verdad transaccional.

---

## 5. Qué se puede reutilizar (no duplicar, según la orden)

- **KYC**: `kyc_verifications`, `/api/kyc/{status,draft,submit,upload}`, `/admin/kyc/{stats,pending}`
  con `requireAdmin`, y `wallet_kyc_status` en `users`. Sirve como nivel de límite de EGPay:
  hay que enlazar `WALLET_LIMITS` al estado KYC en vez de a un número fijo.
- **Paneles**: `kyc-dashboard/` y las rutas `/admin/*` existentes. Un módulo financiero
  complementario (cola de revisión, conciliación) debe montarse sobre `requireAdmin`, no crear
  un tercer panel.
- **Mecánica de dinero**: `creditWallet`/`debitWallet` con comparador de saldo previo son la
  única primitiva fiable; el libro mayor debe construirse encima de ellas, no sustituyéndolas.
- **Transferencias P2P** con pending/accept/cancel y reclamación atómica: patrón correcto que
  debe copiarse en depósitos, retiradas y pagos QR.
- **`recharge_codes`**: ya valida caducidad, autor y doble uso; es el germen de la red de
  agentes físicos.

## 6. Exterior: bancos, GIMACPAY, USSD

**GIMACPAY** es la infraestructura regional de pagos de detalle del GIMAC (encargada en 2020):
interoperabilidad de tarjetas y monederos móviles dentro de la CEMAC, gestionada por el
agrupación de bancos centrales. El propio BEAC lo describe como la red que asegura la
interoperabilidad monética de tarjetas y mobile money en la CEMAC, y hay documentación de
que conecta bancos, instituciones de microfinanzas y servicios de monedero.
**Verificado**: existe, es regional, y es el carril correcto. **No verificado**: que un
no-banco pueda adherirse por sí mismo, el coste de adhesión y si existe API pública. En la
práctica el acceso se negocia a través de una entidad participante (el banco patrocinador).

**Bancos de Guinea Ecuatorial.** Las fuentes citan cinco bancos comerciales supervisados por
COBAC (CCEI Bank GE, BANGE, SGBGE —excluido por usted del plan—, BGFI Bank GE y otros). No
encontré **ni una sola** evidencia pública de portal de desarrollador, sandbox o API
empresarial de BANGE, CCEI, Ecobank, BGFI o Vista Bank para GQ. Solo constan códigos
SWIFT/BIC y memorias anuales de rendición de cuentas, que no son una API.
**Conclusión honesta**: hoy la integración bancaria en GQ es un expediente comercial, no un
`npm install`. Antes de escribir código de adaptador hay que tener contrato y credenciales.

**Operadores y USSD.** Los operadores móviles del país son GETESA (marca asociada a Orange) y
Muni, con renumeración a 9 dígitos (prefijo 222 en móviles). No encontré servicio de dinero
móvil activo tipo Orange Money en GQ ni pasarela USSD de terceros documentada. Para lograr
USSD hacen falta: acuerdo comercial con el operador, asignación de código corto, pasarela USSD
del operador (sesión, timeouts de 30-120 s, sin cifrado de extremo a extremo) y, en la
mayoría de países, un emisor de dinero electrónico licenciado que respalde los fondos. **Nada de
esto depende de EGChat**: es trabajo de expediente, no de desarrollo.

**Marco legal.** Los textos de referencia están localizados y son citables:
`Règlement N° 04/18/CEMAC/UMAC/COBAC` (servicios de pago, 21-12-2018), que exige a un
establecimiento de pago una **cuenta de cantonnement** (depósito del dinero de los clientes) en un
establecimiento bancario agréé, y `COBAC R-2019/02` de normas prudentales para establecimientos
de pago y emisores de dinero electrónico (anterior `R-2005/02`). Implicación para EGPay:
**EGChat no puede custodiar dinero de clientes por cuenta propia**; el modelo viable es
proveedor tecnológico + banco o emisor licenciado que custodie y liquide, con EGPay como
experiencia de usuario y capa técnica.

## 7. Riesgos que hay que cerrar antes de hablar con un banco

1. **[CRÍTICO] `/api/wallet/reverse/:txId` sin control de administrador** → dinero falso hoy.
2. **[CRÍTICO] Sin libro mayor ni cuadre**: 5.590.912,67 XAF de saldo sin asiento.
3. **[CRÍTICO] Historial rebobinable** por `reset-all`.
4. **Concurrencia**: tres escritores de saldo sin bloqueo (`:3358`, `:3398`, `:4519`).
5. **Estados mentirosos en la app**: operaciones que se muestran `completed` sin proveedor
   (depósitos/retiradas, pasarela sandbox, apuestas resuelta en el teléfono).
6. **Credenciales en el repositorio**: `.env` versionados, plantilla con secretos reales (ya
   saneada localmente), clave de Google Maps facturable y cadena de conexión Neon hardcodeada.
7. **Esquema por delante del código**: columnas AML sin usar; un supervisor leería "controls
   documented, not implemented".
8. **Datos de prueba mezclados con supuestos saldos reales**: 35 monederos con 6,95 M XAF que
   nadie depositó. Hay que etiquetar o limpiar antes de enseñar cifras a un banco.

## 8. Propuesta de ejecución corregida

La fase 1 que usted escribió ("consolidación del núcleo financiero") es correcta, pero le
falta delante un paso que no es opcional y un orden concreto.

| Fase | Trabajo | Esfuerzo nuestro | Depende de | Prueba de cierre |
|---|---|---|---|---|
| **0.5 Cierre de agujeros** | desactivar `reverse` (o `requireAdmin` + ventana + verificación de contraparte), quitar `transactions` de `reset-all`, bloquear los 3 escritores sin concurrencia, ruta duplicada | 1-2 días | nada | `sum(saldos) == sum(asientos)` con prueba de doble petición simultánea rechazada |
| **1 Núcleo contable** | libro mayor de doble entrada, clave de idempotencia, conciliación automática diaria, retiros/depósitos pendientes con revisión (módulo ya escrito y probado), límites ligados a KYC | 2-3 semanas | 0.5 | 20 casos de prueba del punto 25 de su documento, menos los que requieren proveedor |
| **2 Banco patrocinador** | expediente real: BANGE/CCEI/BGFI/Ecobank/Vista, qué API existe, contrato, cuenta de cantonnement, modelo EGChat = tecnológico | 4-10 semanas, **comercial** | usted + dirección del banco | carta de intenciones y credenciales de sandbox |
| **3 GIMACPAY** | adhesión vía el banco participante, certificación, QR y retirada sin tarjeta | 6-12 semanas | fase 2 | operación transfronteriza de prueba |
| **4 QR comercios / servicios** | comercios, adaptador SEGESA y recargas, estados reales del proveedor | 2-3 semanas | fase 1 | pago con comprobante verificable |
| **5 Offline** | reserva real de fondos (hoy el `hold` no reserva), token de un solo uso firmado, contador, caducidad, cola de sincronización, límite por dispositivo | 3-4 semanas | fase 1 | prueba de doble gasto con dos terminales sin red |
| **6 Teléfonos básicos (USSD/SMS/IVR)** | acuerdo con GETESA/Muni, código corto, menú, PIN en canal, SMS de confirmación | 8-16 semanas | operador + licencia | una transferencia completa desde un teléfono sin smartphone |
| **7 Expansión CEMAC** | multimoneda, tipos, adaptadores por país | tras fase 2-3 | regulador | — |

Ninguna de las fases 2, 3 y 6 se puede "programar" primero: su cuello es contractual y
regulatorio. Lo que sí podemos hacer nosotros desde mañana es la 0.5 y la 1.

---

## 9. Estado de los cambios ya existentes (sin desplegar)

| Cambio | Dónde | Estado |
|---|---|---|
| Conciliación manual de depósitos/retiradas + tabla `payment_requests` | rama `fase1-dinero`, commit `6847bc6b` | código escrito y probado en 39 comprobaciones y la migración validada en Postgres local; **sin montar y sin aplicar** |
| Apuestas sin saldo falso + aviso demo + i18n | rama `mobile`, commit `23494cfc` | local, **sin push ni OTA** |
| `.env.example` sin credenciales | rama `mobile`, commit `38559a16` | local; los valores antiguos siguen en el historial |

Conforme a la orden de esperar autorización, nada de esto se ha publicado. Si prefiere el
criterio estricto de "FASE 0 sin tocar código", revierto los dos últimos y dejo el módulo de
conciliación como borrador en la rama apartada.

---

## 10. Fase 0.5 ejecutada y desplegada (2026-11-02, commit `b2dd3f47`, en producción `egchat-api-xlxj`)

Verificado en la URL real tras el despliegue: `/health` devuelve `commit=b2dd3f47`;
`POST /api/wallet/reverse/…` responde **404** (la ruta ya no existe) y las siete rutas de salida
de dinero responden **401** sin sesión; `/` y `/health` en 200 y las lecturas del monedero
(`balance`, `limits`, `summary`, `chats`) siguen respondiendo sin regresión.

Medido sobre `egchat-api/index.js` tras el cambio: **cero** escrituras directas de
`wallets.balance` fuera de `debitWallet` (`index.js:2588`) y `creditWallet` (`index.js:2605`),
que son las dos que comparan el saldo leído con el que había en la fila al escribir
(`.eq('balance', wallet.balance)`); la segunda petición simultánea no encuentra fila y devuelve
`CONCURRENT_UPDATE`.

| Riesgo del apartado 7 | Estado | Dónde |
|---|---|---|
| 1. `/api/wallet/reverse/:txId` sin control | **CERRADO**: ruta eliminada; no la llama ningún cliente (0 referencias en la app). Las devoluciones pasan a ser asiento de dos patas con aprobación de administrador en la fase 1 | `index.js:3427` |
| 3. Historial rebobinable por `reset-all` | **CERRADO**: `wallets`, `transactions` y `recharge_codes` fuera del listado | `index.js:389-406` |
| 4. Escritores de saldo sin concurrencia | **CERRADO**: `hold/:id/capture` reclama la retención y luego cobra con `debitWallet` (`index.js:3385`); `debitWalletWithTx` delega en `debitWallet` (`index.js:5068`); `/api/insurance/contract` cobra antes de emitir la póliza y devuelve el cargo si la emisión falla (`index.js:5667`) | |
| — Límites de operación | Añadido `walletLimiter` a las 6 rutas de salida de dinero que no lo tenían: `cemac/transfers`, `servicios/{segesa,snge,dgi}/pagar`, `supermarkets/orders`, `insurance/contract`, más `wallet/hold` y `hold/:id/capture` | |
| 2. Sin libro mayor ni cuadre | **ABIERTO** → fase 1 | |
| 5. Estados mentirosos en la app | Parcialmente: `deposit`/`withdraw` ya devuelven 501 fuera de sandbox y `withdraw` pide PIN | |

Dos cosas quedan deliberadamente sin cerrar y por qué:

- **PIN en los pagos de servicios.** La app no envía `pin` en `servicios/*/pagar` ni en
  `cemac/transfers` (`src/api.ts:893-903`); exigirlos hoy romperia el flujo. Van con su
  pantalla de PIN en la parte 3 (servicios).

### 10.1 Prueba viva de doble gasto (entorno de pruebas, 2026-11-02)

Entorno aislado en `~/egpay-pruebas` (Postgres local `egpay_pruebas` → PostgREST 16.5 en :3005 →
proxy de camino `/rest/v1` en :3000 → el mismo `egchat-api/index.js` en :5001). Se levanta con
`~/egpay-pruebas/up.sh` y se comprueba con `node ~/egpay-pruebas/race-test.js <teléfono>`.
No toca la base de producción.

| Caso | Ejecutado | Resultado |
|---|---|---|
| Tres capturas simultáneas de UNA retención de 4.000 | `hold` + 3 × `capture` en paralelo | **1 aceptada** (HTTP 200), 1 HTTP 409 «Retención ya en proceso», 1 HTTP 400 «Retención ya procesada». Saldo 5.000 → **1.000**, un solo asiento `payment_capture` |
| Dos pagos de 800 con saldo 1.000 | 2 × `servicios/segesa/pagar` en paralelo | **1 aceptada** (HTTP 200), la otra HTTP 400 con `code: CONCURRENT_UPDATE`. Saldo final **200**, nunca negativo, un solo asiento `service_payment` |

### 10.2 Defecto de producción encontrado por el entorno de pruebas (commit `5fb141aa`)

`logAudit` encadenaba `.catch(() => {})` al constructor de consultas de supabase-js 2.101, que
es *thenable* pero **no tiene método `catch`**: lanza `TypeError` de forma sincrónica. Como
`debitWalletWithTx` llama a `logAudit` **después** de debitar, cualquier pago en
`servicios/{segesa,snge,dgi}/pagar`, `supermarkets/orders` o `cemac/transfers` dejaba el dinero
cobrado y la petición moría sin orden creada; en `servicios/*/pagar`, que no envuelve en
`try/catch`, la promesa rechazada queda sin capturar y **Node 24 termina el proceso** (en Render
sería un reinicio del API en cada pago). Mismo patrón en el auto-seguimiento de `spaces`
(`index.js:6749`). Corregido con `try/catch` y, de paso, el `code` de error del cargo devuelve el
real en lugar de firmar siempre `INSUFFICIENT_BALANCE`.

Evidencia de que el `TypeError` es de la versión instalada y no del entorno:
`typeof supabase.from('t').insert({}).catch === 'undefined'` con `@supabase/supabase-js@2.101.1`.


### 10.3 Barrido completo del patrón y despliegue (2026-11-02, commit `8de66f76`)

El defecto de 10.2 no era aislado. Se barrió todo el backend, la app y las Edge Functions en
busca del mismo encadenamiento sobre un constructor de consultas de supabase-js y quedaron
**13 puntos más**, todos corregidos en `egchat-api/index.js`:

| Zona | Rutas afectadas | Qué silenció el `TypeError` |
|---|---|---|
| Espacios | `spaces/:id/follow`, `posts/:id/like`, `posts/:id/comments` | los contadores de seguidores, "me gusta" y comentarios |
| Espacios/stories (migración) | `ensureSpacesTable`, `ensureStoriesTable`, `call_sessions` | tablas que nunca se crearon sin aviso |
| Historial | `feedback` | el feedback no llegaba a la base |
| Diagnóstico | `admin/run-migration` | informaba "exec_sql no disponible" cuando el fallo real era otro |

Los `.catch` que quedan en el fichero son legítimos, sobre promesas reales:
`storage.updateBucket`, `webpush.sendNotification`, `response.text()/json()` y
`supabase.removeChannel`.

Una Edge Function tenía el mismo error: `supabase/functions/deliver-call-push/index.ts` marcaba
el token Expo no registrado con `supabase.rpc(...).catch()`, así que abortaba la función justo al
limpiar tokens muertos. Convertido a `await` (commit local `d130115a` en la rama `mobile` de la
app; se desplegará con `supabase functions deploy` o con el push de esa rama).

**Verificación en el entorno de pruebas, tras el barrido** (misma batería que 10.1, usuario nuevo):
tres capturas simultáneas de una retención de 4.000 → 1 aceptada, HTTP 409 y HTTP 400, saldo final
1.000, un asiento `payment_capture`; dos pagos de 800 con saldo 1.000 → un HTTP 200 (saldo 200) y
un HTTP 400 `CONCURRENT_UPDATE`, un asiento `service_payment`. `RESULTADO = OK: no hay doble gasto`
y el proceso sigue vivo después del pago (`/health` 200), que era el fallo de 10.2.

**Desplegado y medido en producción** (`egchat-api-xlxj`, `/health commit=8de66f76`):
`POST /api/wallet/reverse/…` 404 (ruta eliminada) · `hold`, `segesa/pagar`, `insurance/contract`,
`wallet/balance` 401 sin sesión · `admin/reset-all` 403 · `/health` 200 después de las sondas, sin
reinicio.

Defecto encontrado fuera del dinero y **aplazado**: en `spaces/:id/follow` (dejar de seguir) se envía
`update({ followers_count: supabase.rpc ? undefined : 0 })`, que siempre produce `undefined` y por
tanto no actualiza nada; el decremento real dependía de `exec_sql`, que no existe en producción. Va
con la fase de Espacio Dulce, donde se decide si los contadores llevan un RPC de incremento o se
leen del recuento de filas.
