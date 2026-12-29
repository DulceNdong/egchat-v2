---
inclusion: auto
name: pin-obligatorio-transacciones
description: Estado del PIN de pagos al 2026-11-11 — cambio de PIN arreglado y OTA `1433f6df`; limpieza total ejecutada (con_pin=0 en 38 usuarios), todos crean PIN desde cero
---

**Medido el 2026-11-10 contra producción (`/health` = `438a298f`):** el PIN (`pin_hash` en `users`, bcrypt)
se crea con `POST /api/auth/setup-pin`, se consulta con `GET /api/auth/has-pin` y se verifica con
`POST /api/auth/verify-pin`; las tres responden 401 sin token, así que **crearlo y usarlo sí funciona**.

- **Se exige** en `wallet/transfer`, `wallet/transfer/pending`, `wallet/withdraw`,
  `payments/withdraw/confirm` y `wallet/hold/:id/capture`.
- **No se exige** en supermercados, salud, taxi, seguros (contrato y solicitud), servicios
  SEGESA/SNGE/DGI/correos, `djangue/:id/pay`, `djangue/manual-payout`, CEMAC, recharge-code ni deposit —
  y todas mueven dinero real.
- **No es obligatorio de verdad:** si el usuario no tiene `pin_hash`, la comprobación devuelve `ok` y la
  operación pasa sin PIN. Solo la transferencia del chat fuerza a crearlo (`onNeedSetupPin`).
- El clon de entrega tiene **~38 líneas sin commitear** que añaden la comprobación a esas rutas, pero no se
  empujaron ni desplegaron.

**Why:** el usuario preguntó «si ya puedo crear y usar el pin obligatorio para todas las transacciones»; la
respuesta honesta era «se crea, pero solo cubre cartera».

**How to apply:** el orden importa — primero el cliente (pedir el PIN y mandarlo en esas pantallas, y forzar
la creación), publicar OTA, y **solo después** commit+push del API y despliegue. Si se despliega el servidor
antes, los pagos de las apps publicadas fallan con `PIN_REQUIRED`. Push y despliegue exigen autorización
nominal: ver [[produccion-sin-via-de-ejecucion-propia]] y [[feedback-produccion-requiere-orden-nominal]].

**2026-11-10: el «Crear PIN de pago» de Ajustes no dejaba cambiar el PIN.** Los dos modales
(`src/components/wallet/SetupPINModal.tsx` en Ajustes y `src/components/ui/SetupPinModal.tsx` en el gate de
pagos) arrancaban siempre en «crear» y llamaban a `setup-pin` sin `currentPin`, así que el servidor devolvía
403 «PIN actual incorrecto» y el modal se reiniciaba en bucle. Arreglado con sonda a `has-pin`, paso `current`
verificado con `verify-pin`, `currentPin` enviado a `setup-pin` y auto-curación a `current` ante un 403. Clave
nueva `xtCambiarPINDePago` en ES/FR/EN/PT. OTA del grupo `1433f6df` verificada en manifiesto (iOS
`01a1c511-4925-712d-8991-9f7a94ca902e`, Android `01a1c511-4925-7d8a-9266-3037a59a6205`, HTTP 200 las dos).

**2026-11-11: limpieza CERRADA.** Su pegado del `UPDATE` y el sondeo dieron `usuarios_total=38 · con_pin=0 · sin_pin=38`: nadie conserva PIN y todos lo crearán en el primer pago. La OTA que suelta la copia local (`walletPIN.syncWithServer`) es el grupo `1433f6df`, verificado en manifiesto. El respaldo `users_pin_hash_respaldo_20261110` quedó como archivo, no se pegó.

**2026-11-10: orden «limpia todos los PINes existentes» — mitad cliente hecha, mitad servidor pendiente.**
Cliente: `walletPIN.syncWithServer()` en el arranque (`app/_layout.tsx`) y en `cargarExtras` de Ajustes →
Perfil borra la copia local (`egchat_wallet_pin_hash|_set|egchat_wallet_pin`) si el servidor ya no tiene PIN;
va en la misma OTA. Servidor: **pendiente su pegado** de
`UPDATE users SET pin_hash = NULL WHERE pin_hash IS NOT NULL;` (md5 `b0e0d26209a93c8fb0ffc79948b7cf64`,
1 línea, 61 bytes), y después `PEGAR_verificar_pines.sql` debe dar `con_pin = 0`. Respaldo opcional en
`PEGAR_respaldo_pines_opcional.sql` (tabla `users_pin_hash_respaldo_20261110`), dejado a propósito fuera del
portapapeles para que el gesto sea una sola mutación.
