---
inclusion: auto
name: hoja-ruta-por-partes
description: El usuario exige entregar EGCHAT por bloques en orden fijo (mensajes → cartera → servicios → ajustes → Espacio Dulce) y que se le diga qué falta en cada uno
---

El plan de trabajo del producto, fijado por el usuario el 2026-11-02: «necesito que
hagas el trabajo por partes, quiero que me digas qué falta en mensajes para que
funcione 100 %». El orden es **mensajes → cartera → servicios → ajustes → Espacio
Dulce** (él lo escribe «espcio dutti»), y cada bloque se entrega cerrado antes de
empezar el siguiente.

**Why:** no puede revisar varias áreas a la vez (un solo iPhone, sin terminal ni
paneles) y ya perdió tiempo con avances dispersos; además el backend y la app se
despliegan por separado, así que un bloque a medias no es verificable.

**How to apply:** dentro de cada bloque, abrir con un listado de «qué falta para el
100 %» agrupado en lotes, y no saltar al siguiente área mientras un lote quede sin
verificación. La verificación se hace contra el API local de pruebas
([[entorno-pruebas-egpay]]) cuando no se puede desplegar; los cambios de app van al
worktree `mobile` ([[topologia-backend-y-builds]]).

**Estado al 2026-11-06:** ajustes queda cerrado (el índice único de A1-b sí está aplicado en
producción). Espacio Dulce está completo en cliente, API y base —E1 pegado y sondeado: 10/10 tablas,
16/16 claves foráneas— y lo único que falta es una build nueva, que es zona de la otra sesión. La
parte activa es **mensajes**: el lote 4 ya está desplegado y esperando su DDL, y los lotes 1-3
(lecturas/notificaciones, tiempo real/presencia, multimedia) siguen abiertos. Ver
[[mensajes-lote-4-desplegado-sql-pendiente]].

**Estado al 2026-11-07 (Djangue): cerrado el backend** —commit `d7bfaa1` desplegado en xlxj (`/health`
d7bfaa14), las 19 rutas responden 401 sin token y el esquema ya estaba en la base real; queda solo la
prueba con login desde la app. Ver [[djangue-estado-produccion]] y [[produccion-sin-via-de-ejecucion-propia]].

**Estado al 2026-11-09 (build + OTA):** con mensajes, cartera, servicios, ajustes y Djangue cerrados
en base y API, falta la build y las pruebas con login. El build local falló dos veces (cert revocado
en login + perfil expo.dev sin capabilities); el cert ya se borró con orden nominal. El usuario
redirigió a **cloud build en `reddington120`** (14 libres este mes): la sesión `b35c2252` es dueña
del build **143** y del submit, pendiente solo de que el usuario haga 3 clics (Remove del Provisioning
profile de EGCHAT/NotifService/Share en expo.dev, sin tocar el certificate). **OTA publicada el 09-11**
(`01a1bf70` en fbed710e/testflight, con el candado de dígitos): la build 143 la aplica en su primer
arranque; las builds 130/133 instaladas miran al proyecto viejo de `dutti98` y no la reciben. Ver
[[eas-build-workspace-mechanics]], [[build-testflight-bloqueada-credenciales]] y
[[ota-canales-y-verificacion-en-dispositivo]].

**Estado al 2026-11-09 (LIA integral cerrada):** API `438a298` en `DulceNdong/egchat-api@main` y
sirviendo (`/health` = `438a298f`): LIA consulta notificaciones y estado de Djangue, fija el idioma con
guardia en servidor y lee imágenes con comentario del usuario. OTA `510f59c7` publicada e icono limpio
commiteado (`4692e6c3`, rama local `lia-0711`). Falta solo la build 143 (3 clics del usuario) y las
pruebas con login. Ver [[ota-canales-y-verificacion-en-dispositivo]] y [[lia-voz-y-pronunciacion]].

**Estado al 2026-11-10 (builds hechas):** iOS **145** (`7ea9bd53`, enviada a TestFlight) y APK Android **132**
(`c6f26099`) terminados y verificados por dentro: los dos apuntan al proyecto `6ec282e1`, canal `testflight`,
runtime 1.0.0, e incluyen el icono +18 % (`a4f49d79`). OTA `e13a6227` publicada con «E G chat». Repaso del
usuario («comprueba lo pendiente») dado: LIA, djangue, idioma, imagen+comentario y espacios están en
producción; queda la prueba en los teléfonos y el **PIN obligatorio**, que solo cubre cartera
([[pin-obligatorio-transacciones]]).

**Estado al 2026-11-10 (PIN de pagos):** el cambio de PIN ya funciona en los dos modales (antes bucle de 403)
y la OTA `1433f6df` está verificada en `6ec282e1`. La limpieza total de PINes solo espera su pegado de
`UPDATE users SET pin_hash = NULL…` (ver [[pin-obligatorio-transacciones]]); el cliente ya suelta la copia
local cuando el servidor no tiene PIN. El bloque siguiente es **cartera Lote D** (limpiar los saldos de
prueba): sigue abierto y es mutación sobre la base real, así que exige su orden nominal
([[feedback-produccion-requiere-orden-nominal]]).

**Estado al 2026-11-11:** PIN de pagos **cerrado** (`con_pin=0` en 38 usuarios; todos lo crean desde cero) y OTA
`1433f6df` sirviendo. En cartera, el alta de pruebas ya abona contra `SYS-DISCREPANCY` (commit `56f9c39` en
`DulceNdong/egchat-api@main`) y el Lote D está medido con 0 desfasados; falta solo su pegado del asiento que
deja la caja en 0 (v4, ver [[cartera-lotes-en-produccion]]). Tras eso, el siguiente bloque es **servicios y
ajustes** (ambos cerrados) y luego **Espacio Dulce**.
