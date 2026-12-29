---
inclusion: auto
name: dos-libros-mayores-competidores
description: Dos sesiones con libros mayores incompatibles en EGPay; falta decidir cuál gana y el DDL está en manos del usuario para pegarlo en Supabase
---

Desde 2026-11-02 hay dos implementaciones del libro mayor en el mismo proyecto:
la mía (`egchat-fase1/egchat-api/egpay-ledger.js` + `egpay_ledger.sql`, módulo
Node con estado `posting` y cadena de hashes) y la de otra sesión de Qoder
(`Desktop/EGCHAT_NATIVA/egchat-api/migrations/2026-11-02_ledger_lote_b.sql`, que
además instala un disparador `ledger_journal_apply_wallets` que escribe
`wallets.balance` desde SQL). El CHECK de estado de lote_b no admite `posting`,
así que aplicada junto a mi módulo bloquea todos los asientos; y su disparador
duplicaría el movimiento que ya hace `egpay-core.js`.

**Why:** el programa maestro prohíbe un segundo saldo y un segundo camino para
mover dinero; esto es exactamente eso, y ambas sesiones comparten la base de
pruebas local `egpay_pruebas` (Postgres en /tmp), por lo que se pisan estados.

**Cómo son las dos, medido el 2026-11-02 (para no volver a leerlo entero):** el
diseño de lote_b (autoría de la sesión que trabaja en `Desktop/EGCHAT_NATIVA`; este
fichero está escrito en primera persona desde la otra sesión, así que «el mío» es
`egchat-fase1` y «lote_b» es el ajeno) es «el libro manda»: el API llama al RPC `ledger_post` y un
disparador aplica el delta a `wallets.balance` con `FOR UPDATE`; impone en la
base ≥2 líneas, debe=haber, inmutabilidad y un monedero por (usuario, divisa).
A cambio no tiene cadena de hashes, ni retenciones/`hold`, ni pago offline, ni
canales USSD, ni costura de proveedor, ni apertura de saldos, ni un solo test, y
está sin commitear sobre `main`. El mío tiene todo eso con 11 suites verificadas,
pero mueve el saldo desde JS con concurrencia optimista (no atómico) y las reglas
sólo las vigila el código. Sus cuentas tampoco coinciden: `USR-CASH-<8>` frente a
`USR-<uuid completo>` — desplegados los dos, cada cliente queda con dos cuentas
espejo, y el trigger + `egpay-core` movería cada euro dos veces.

**Decisión del usuario (2026-11-02):** congelar. «esperaremos que termine el
otro, tú no hagas nada por ahora». Nada de mi rama se fusionó ni se desplegó;
quedan dos commits locales en `fase1-dinero`.

**RESUELTO 2026-11-03 — gana el libro en SQL.** El usuario delegó la elección («pues elijes el
mejor, y sigues con todo lo demas») y se desplegó sobre `lote_b`: B → B-2 → E → API (`bb542a57`)
→ C. La señal `4|0|35|4` y el `4 | 35` del candado confirman que el DDL entró completo. Estado
actual y lo que queda (Lote D): [[cartera-lotes-en-produccion]]. Mi rama `fase1-dinero`
(`egchat-fase1`) sigue sin fusionar y ya no es el camino de escritura; el programa maestro
quedó satisfecho porque el único camino del saldo es `ledger_post()`.

**El pegado es tarea del usuario, y se verifica solo (2026-11-03).** Se le entregó el DDL
en el portapapeles más el enlace al editor SQL del proyecto; la señal de que entró
completo es que `feedback` pase de 404 a existir y que su última tabla dé
`cuentas_sistema=4 | asientos=0 | monederos=35 | indices_clave=4` (35 son los monederos
reales de la beta: si sale otro número, entre tanto se movió datos o la base ya no coincide).
`NOTICE` sobre triggers internos o sobre `uix_wallets_user_currency` son informativos, no fallos.

**How to apply:** antes de desplegar cualquier SQL, confirmar con el usuario qué
libro mayor manda y si lote_b llegó a producción. Mi recomendación pendiente de
autorización: conservar mi rama como camino de escritura, adoptar de lote_b solo
las guardias que no mueven dinero (≥2 líneas y cuadre al cerrar, índice único de
monedero, FK/CHECKs, la idea del «no insertar asiento cerrado por fuera» adaptada
a `posting`) y **no** desplegar `apply_wallets` ni `ledger_post`; convertir el
libro en única fuente del saldo sería una reescritura de `egpay-core` de varios
días. Mis verificaciones de dinero se hacen en una base aislada (`egpay_mio`,
PostgREST :3007, proxy :3009, API :5002) para no contaminar ni ser contaminado.
Relacionado: [[feedback-esperar-a-la-otra-sesion]], [[entorno-pruebas-egpay]].
