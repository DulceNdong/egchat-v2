---
inclusion: auto
name: i18n-agentes-y-manifiestos
description: Regla del proyecto: cualquier agente que i18n-ice código debe emitir un manifiesto JSON de claves ES/FR/EN/PT; los manifiestos de subagentes se validan antes de fusionar
---

En este repo, cuando se delega la traducción de literales a `t('KEY')` a subagentes,
cada agente **debe escribir su manifiesto** `{"ES":{...},"FR":{...},"EN":{...},"PT":{...}}`
en `/tmp` como paso obligatorio de su entrega. Un agente que edita fuentes y no
registra las claves deja cientos de claves huérfanas que renderizan el nombre de la
clave en la app.

**Why:** en la sesión del 2026-10-30, siete agentes de i18n editaron 81 ficheros; dos
(N, C) jamás emitieron manifiesto y uno agotó el tope de turnos sin editar. Hubo que
recuperar ~700 pares clave↔texto emparejando líneas `+`/`-` del `git diff` por
esqueleto de línea, y un 30 % de los pares salía corrupto (colores hex y nombres de
estilo mezclados con el literal). Otro agente confesó haber **preservado
deliberadamente** los emparejamientos erróneos que se le pasaron, incluyendo un
fragmento de código como traducción: su manifiesto fue descartado.

**How to apply:** (1) al delegar, exigir manifiesto y prohibir tocar `src/translations.ts`
o cualquier fuente ajena al encargo; (2) nunca fusionar un manifiesto de subagente sin
validar paridad de sets entre los 4 idiomas, que todos los valores sean string y que
ninguna clave falte; (3) ante claves huérfanas ya creadas, lanzar agentes
**solo de traducción** que lean la lista de ficheros+claves y escriban su JSON, en vez de
recovery por diff; (4) fusionar en dos pasadas (primero los manifiestos con autoría
completa, después los de recuperación) porque el script de fusión ignora la clave si ya
existe — el primero gana; (5) cerrar siempre con el auditor (`claves usadas sin definir: 0`,
0 duplicadas, 4 bloques del mismo tamaño) antes de commitear.

Véase también [[topologia-backend-y-builds]] (la rama `mobile` es donde vive este trabajo).
