# Mini-app de Educación (/educacion): welcome, registro de centro, listado y detalle

El commit añade la mini-app `/educacion` con cinco pantallas nuevas bajo `app/educacion/` (welcome animada, registro de centro con 4 fotos, listado con filtros, detalle con tabs), la entrada desde `servicios.tsx` (que ya navega a `/educacion` en lugar de abrir el modal viejo), el cliente `escuelaAPI.registrarCentro` con POST multipart a `/api/escuelas/registro`, y 40 claves i18n `edu*` en ES/FR/EN/PT fusionadas en `translations.ts`. Las pantallas de matrícula existentes bajo `app/servicios/escuela/[id]/` no se tocaron y el manifiesto tiene paridad 40/40/40/40.

El problema está en que el bucle central del pedido del usuario —«dar de alta al centro para que este salga en la lista de los centros existentes»— no queda cerrado en ningún punto: el registro apunta a una ruta que no existe en el backend, y el listado y el detalle leen datos estáticos, no el servidor. Además, borrar la clave `education` de las traducciones rompe la etiqueta del propio botón de entrada en Servicios.

**Verdict**: NEEDS_CHANGES

## High-level view

La arquitectura de pantallas es razonable y está bien aislada (Stack propio, reutilización de las rutas de matrícula, todo el texto por `t()`), pero la integración con datos es inexistente: `centros.tsx` y `centro/[id].tsx` consumen el array estático `EDU_SCHOOLS`, así que un centro recién registrado no puede aparecer jamás en la lista, y las fotos que exige el registro no se muestran en ninguna parte (la galería del detalle son tres emojis). El endpoint al que postea el registro no existe en el repo del API, de modo que el alta fallará con 404 en producción. La clave i18n `education` fue eliminada de los cuatro idiomas pese a que `servicios.tsx` y `business-profile.tsx` la siguen usando, lo que hace que la tarjeta de entrada muestre el literal «education» en crudo. El salto de welcome para administradores de centro compara contra un rol `school_admin` que el backend nunca asigna.

## Issues (9)

1. **Clave i18n `education` borrada pero en uso** — confirmado. `t()` devuelve la clave cuando falta: la tarjeta «Educación» de Servicios (`servicios.tsx:65`) y la categoría de `business-profile.tsx:51` mostrarán «education» en crudo. Restaurar la clave (o añadir `eduService` y cambiar los `labelKey`).
2. **POST /api/escuelas/registro no existe en el backend** — confirmado. Cero coincidencias de `escuelas` en todo `egchat-api/`; el registro devolverá 404 contra producción. Falta el endpoint (y su tabla/columnas de fotos) antes de que esta pantalla sirva de algo.
3. **El alta no alimenta la lista** — confirmado. `centros.tsx` y `centro/[id].tsx` leen `EDU_SCHOOLS` (estático) sin ningún fetch; un centro registrado nunca aparece en el listado ni tiene detalle, que es el requisito central del usuario. Hace falta un GET (p. ej. `/api/escuelas`) y consumirlo en ambas pantallas.
4. **Las fotos del registro no se pintan en ningún sitio** — confirmado. La galería 16:9 del detalle son 3 placeholders de emoji y las tarjetas del listado también; las 4 fotos recogidas (fachada/aulas/patio/equipo) no viajan a ninguna pantalla. Exigía el usuario: «deben ser acompañados de fotos de las fachadas, aulas…».
5. **El skip de welcome está muerto** — confirmado. El chequeo `role === 'school_admin'` nunca puede pasar: ese rol no existe en el backend y el propio registro no lo asigna. Definir el rol (y su asignación al registrar) o quitar el chequeo.
6. **La pestaña «Noticias» no es noticias** — confirmado. El tab `noticias` navega a `/resumen`, que es el resumen de matrícula (documentos y plazas), sin contenido de noticias. El usuario pidió explícitamente «y las noticias».
7. **6 campos en el registro, no 7** — probable. Especificación: tipo + 7 campos; implementado: tipo, nombre, ciudad, teléfono, email, descripción (6). Falta al menos dirección/localización.
8. **Los tabs navegan en vez de cambiar contenido** — probable. Cada tab hace `router.push` y abandona el detalle; el estado `activeTab` es cosmético. Decidir si el detalle muestra contenido embebido o si los tabs son solo accesos directos (entonces quitar el estado).
9. **`Contactar` siempre cae en el alert** — confirmado. Ningún elemento de `EDU_SCHOOLS` lleva `chat_account_id`; el botón nunca abre chat tal como están los datos. Debe venir del registro o del GET futuro.

<details>
<summary>Details</summary>

### Welcome: animación y salto

`app/educacion/index.tsx` monta el giro continuo del logo con `Animated.loop` (6 s/vuelta, native driver) y la rotación de frases cada 3 s con fade de 400 ms. El índice de frase cambia en el mismo instante en que arranca el fade-out, así que la nueva frase entra ya durante el desvanecimiento; visualmente aceptable, aunque lo canónico sería cambiar el texto en el punto de opacidad 0. La cita «Vale más un pueblo culto que rico» es el único literal no localizado, tal como se pidió, y su atribución sí va por `t('eduQuoteAttr')`.

El salto directo para administradores de centro corre en un `useEffect` con `SessionManager.getUser()`, pero el rol comparado (`school_admin`) no existe en ningún punto del backend: grep en `egchat-api/` da cero coincidencias y ningún flujo (incluido el propio registro) asigna ese rol. El efecto es código muerto que no puede dispararse jamás (confirmed). Mientras el backend no defina el rol, el «skip de welcome» del enunciado no está implementado de facto.

Un matiz de ciclo de vida: el `useEffect` del salto no se cancela; si el usuario sale de la pantalla antes de resolverse la promesa, `router.replace` se ejecuta igualmente sobre la navegación. No rompe nada hoy (el chequeo nunca pasa), pero conviene montarlo con guardia si algún día se activa la rama.

### Registro: formulario y envío

El formulario valida nombre, tipo, ciudad, teléfono y 4 fotos (todas las ranuras), con email y descripción opcionales. Son 6 campos, no los 7 de la especificación (likely: falta dirección o responsable, y el backend tampoco los mandará). La selección de fotos usa `expo-image-picker` con `launchImageLibraryAsync`, calidad 0.8 y recorte 1:1; `mediaTypes: 'images' as any` usa el valor string en lugar del objeto `MediaType` de la API actual, funciona pero es un cast que puede romper al subir la versión del picker.

El envío construye un `FormData` con los campos planos más `foto_<i>` / `foto_label_<i>` por imagen y Bearer si hay token. Bien en el cliente; el problema es la otra punta: `egchat-api/` no contiene ninguna ruta `escuelas` (confirmed), así que el POST contra producción es un 404 garantizado. La promesa de «registro correcto → toast → `/educacion/centros`» solo se verá cuando el endpoint exista. Y cuando exista, la lista seguirá sin mostrar el centro (issue 3), así que la experiencia de éxito llevaría a una lista que no contiene lo recién creado.

Detalle de robustez: no hay control de tamaño de imagen (quality 0.8 mitiga) ni manejo de cancelación del picker, y el error del servidor se muestra por `err?.message`, suficiente.

### Listado y detalle: datos estáticos

`centros.tsx` filtra `EDU_SCHOOLS` con cinco chips (todos/pública/privada/técnica/universidad); `profesional` se mapea a la rama técnica y `universidad` además por `/univers/i` en `level` — colchón razonable para los datos heredados. `centro/[id].tsx` muestra la ficha, el teléfono con `Linking.openURL('tel:…')`, la galería horizontal y los tres tabs, más el botón `Contactar` condicionado a `chat_account_id`.

Todo esto funciona solo contra el array estático: no hay un solo `fetch` en las dos pantallas. La consecuencia estructural es que la mini-app tiene dos mitades que no se tocan: el registro (que apunta al servidor) y el consumo (que apunta a constantes). El requisito del usuario —que el centro dado de alta salga en la lista— exige un GET de centros y que `centros.tsx`/`centro/[id].tsx` consuman el servidor, con el estático como fallback. Además los ids de tres escuelas existentes cambiaron de `s1..s3` a UUID prefabricados `a1b2c3d4-…`; inofensivo hoy (todo se resuelve dentro del mismo array), pero es un cambio de identidad sin migración que reaparecerá cuando los ids pasen a venir de la base.

La galería «16:9» usa `aspectRatio: 16/9` sobre tres placeholders de emoji, y las tarjetas del listado usan un emoji: las 4 fotos obligatorias del registro no se muestran en ninguna pantalla (confirmed). El tab «Noticias» navega a `/servicios/escuela/[id]/resumen`, que pinta documentos y plazas de la matrícula, no noticias (confirmed) — el usuario las pidió explícitamente.

Los tabs hacen `router.push` a las rutas de matrícula reutilizadas; el `activeTab` local nunca gobierna contenido, así que volver del push restaura siempre «matricula» resaltado. Como acceso directo está bien; como tabs, engaña.

### i18n: manifiesto y paridad

El manifiesto `i18n-manifest.json` tiene exactamente 40 claves en cada idioma, los cuatro sets idénticos y todos los valores string. Verificado contra el código: las 32 claves usadas directamente más las 8 dinámicas (`eduPhrase1-4` vía `PHRASE_KEYS`, `eduPhoto*` vía `FOTO_LABELS`) existen en `translations.ts` en los cuatro bloques. Auditoría limpia en la parte nueva.

La regresión está fuera de lo nuevo: el commit **borra** la clave `education` de ES/FR/EN/PT, pero `servicios.tsx` (etiqueta de la propia tarjeta de entrada) y `business-profile.tsx` (categoría de negocio) la siguen llamando; `t()` cae a devolver la clave, así que en pantalla se verá «education» en crudo (confirmed). El auditor del coder solo cubrió las claves `edu*` nuevas y no detectó el borrado. Es una corrección de una línea por aparición, pero es visible en la pantalla principal de Servicios, que es la puerta de esta mini-app.

### Entrada desde servicios y rutas intactas

La entrada está bien hecha: `educacion` sale de `MODAL_SERVICES` y entra en el mapa `ROUTES` → `/educacion`; la tarjeta del grid público mantiene `id: 'educacion'` con `labelKey: 'education'` (la clave ahora rota). `EducacionModal` queda montado pero inalcanzable (dead code; se puede conservar como fallback web, aunque hoy tampoco se dispara). Ningún fichero bajo `app/servicios/escuela/[id]/` se modificó: `alumno`, `documentos`, `confirmacion`, `cursos` y `resumen` están intactos (confirmed por diff vacío). `alumno.tsx` resuelve el `id` del segmento de URL, compatible con los pushes del detalle.

### Test coverage

El coder registró en el commit: `tsc --noEmit` EXIT 0, auditoría `t()` con 0 claves usadas sin definir (desmentida para `education`, que vive fuera de los ficheros `edu*`), y `expo export --platform web` EXIT 0. No hay pruebas del bucle registro→listado porque el bucle no existe; cuando se añada el GET, esa es la primera prueba que hace falta.

</details>

<details>
<summary>Files changed</summary>

- `app/educacion/_layout.tsx` — Stack de la mini-app, header oculto.
- `app/educacion/index.tsx` — welcome: logo girando, frases rotativas, cita del presidente, dos botones, skip por rol (muerto hoy).
- `app/educacion/registro.tsx` — alta de centro: 4 tipos, 6 campos, 4 fotos con labels, POST multipart.
- `app/educacion/centros.tsx` — listado con chips de filtro sobre `EDU_SCHOOLS` estático.
- `app/educacion/centro/[id].tsx` — detalle: galería placeholder 16:9, ficha, tabs que navegan a matrícula, Contactar.
- `app/(tabs)/servicios.tsx` — `educacion` sale del modal y entra en `ROUTES` → `/educacion`.
- `src/api.ts` — `escuelaAPI.registrarCentro` (multipart, min 4 fotos) hacia `/api/escuelas/registro`.
- `src/components/services/EducacionModal.tsx` — botón «Ver cursos» diferido 350 ms tras cerrar el modal (ahora inalcanzable).
- `src/data/serviciosPublicos.ts` — `School` gana `tecnica`/`universidad`, `description`, `chat_account_id`; ids s1-s3 rehechos.
- `src/translations.ts` — +40 claves `edu*` ×4 idiomas; **borrada** la clave `education` (regresión).

Diff completo: `git diff ebe6867e 907c0af3` en el repo de EGCHAT_NATIVA.

</details>
