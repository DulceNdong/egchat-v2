# Centro Legal EGCHAT — estado y decisiones (12-11)

## Lo que existe hoy (medido)

- `egchat-mobile/app/ajustes/acerca.tsx` → sección «Ajustes legales» con tres filas:
  - Términos de servicio → abre `https://egchat-v2.vercel.app/terms`
  - Política de privacidad → abre `https://egchat-v2.vercel.app/privacy`
  - Licencias de código abierto → `Alert.alert` con lista fija
- Las dos URLs de Vercel devuelven la misma cáscara SPA (`<title>EGCHAT v2.5.2</title>`), no un documento legal.
- No hay documentos legales en el repositorio (`terms`/`privacy` sin contenido).
- No existe registro de aceptaciones: ni tabla, ni endpoint, ni almacenamiento local.
- `app/kyc/step-5.tsx` tiene casillas de consentimiento que solo viajan en el borrador KYC.
- Servicio `src/services/e2e.ts` (TweetNaCl) existe pero **solo** se usa para el respaldo
  cifrado del historial de chats (`app/ajustes/historial-chat.tsx`). La mensajería normal
  **no** es de extremo a extremo: se guarda en Supabase y viaja por TLS. La política debe decirlo así.
- Fotos de KYC: `src/services/kycEncryption.ts` cifra la imagen antes de subirla.
- Idiomas de la app: ES/FR/EN/PT (`src/translations.ts`, 4 bloques de ~3.300 claves).

## Defecto de las capturas del 12-11

Claves i18n inexistentes que se pintan en crudo:
- Captura 2 (Agregar cuenta) y 3 (lista de cuentas): `walAccountTypeCurrent`,
  `walAccountTypeSavings`, `walAccountTypePayroll`, `walAccountTypeInvestment`.
- Captura 4 (KYC paso 2): `kyDniLabel`, `kyPassport`, `kyResidencePermit`.
- Extra del mismo modal: la nota del saldo inicial está hardcodeada en español.

Causa: `app/(tabs)/monedero.tsx` y `app/kyc/step-2.tsx` llaman `t(clave)` con claves que
nunca se añadieron a `src/translations.ts`; `t()` devuelve la clave tal cual.

## Decisiones del Centro Legal

- El contenido vive en el bundle (`src/legal/`), no en la red: los documentos deben abrirse sin conexión.
- La base guarda metadatos y versiones (id, versión, idioma, fechas, estado, URL, hash), no el cuerpo.
- Idiomas legales: ES, FR, EN, 中文（简体）. PT no se pidió; si el idioma de la app es PT se
  muestra ES y el selector permite cambiarlo.
- Aceptaciones: `user_id`, documento, versión, idioma, fecha/hora y origen. Sin IP.
- Re-aceptación: aviso al arrancar cuando el servidor declara una versión vigente no aceptada.
- La mensajería NO se describe como cifrada de extremo a extremo.
- EGCHAT no se presenta como banco ni entidad financiera autorizada.

## Implementado el 2026-11-12 (OTA `5f87cd1a`)

- Contenido: `egchat-mobile/src/legal/content/terms.ts` y `privacy.ts`, 24 apartados por
  documento y 4 idiomas (es/fr/en/zh), con los mismos ids de sección en los cuatro.
- Lector: `app/ajustes/legal.tsx` (WebView, índice con anclas, selector de idioma persistido
  en `cfg_legal_lang`, versión/fechas, aceptación). El botón «Abrir versión web» solo
  aparece si `EXPO_PUBLIC_LEGAL_SITE_URL` tiene valor; hoy está oculto a propósito.
- Ajustes → Acerca: las filas de Términos/Privacidad abren `/ajustes/legal?doc=terms|privacy`
  (ya no van a `egchat-v2.vercel.app`).
- Aviso de aceptación al arrancar: `src/components/legal/LegalConsentGate.tsx`, montado en
  `app/_layout.tsx`; si no hay token no aparece; «Más tarde» permite seguir usando la app.
- Registro local: `src/legal/acceptance.ts` (`legal_acceptances_v1` + cola de reintento).
- API: `GET /api/legal/requirements` y `POST /api/legal/acceptance` añadidos al `index.js`
  del clon de entrega. **Desplegados el 12-11 a las 11:05**: `xlxj` sirve `f631638f` y ambas
  rutas responden 401 sin token. Sin IP, upsert idempotente por
  `(user_id, document_id, version)`, rechaza documento/versión/idioma desconocidos.
  Ojo: en ese clon hay cambios sin commitear de otra sesión (`DELETE /api/chats/:chatId`),
  que **no** viajaron en el push.
- SQL para pegar: `PEGAR_legal_aceptaciones_1_tabla.sql` (tabla, md5 afc0812a…),
  `PEGAR_legal_aceptaciones_2_rls.sql` (RLS, md5 16f1ef53…) y
  `PEGAR_legal_aceptaciones_3_verificar.sql`. La tabla no existe (sonda PGRST205 del 12-11).
- OTA 1.0.0: grupo `5f87cd1a-87e1-45b7-a622-e7fb3272ce16` (sustituido).
- **12-11 10:00 — OTA 1.1.0** con el texto revisado: más breve y explicativo, párrafos
  justificados (`text-align: justify` + guionado), misma cobertura y mismos ids. Grupo
  `b50cddfe-c2f2-4d22-8b8d-9081f47464b1`, iOS `01a1cf33-df60-70bc-b753-c6c86e0a627b`,
  Android `01a1cf33-df60-7717-bc10-8bda7d41b82f`; manifiestos releídos. El cambio de
  versión obliga a volver a aceptar (histórico 1.0.0 conservado en el registro).
- El pegado del SQL falló en el `SELECT` de verificación (`42P01 relation does not exist`):
  el `CREATE TABLE` no se había ejecutado. Orden correcto: archivo 1 solo y comprobar
  «Success», luego archivo 2 (RLS), y solo después el 3.
- **12-11 11:12 — SQL cerrado:** `legal_acceptances` existe (sonda `200 []`) y RLS quedó
  activada («Success»). Con la clave pública no hay políticas, así que solo el servidor
  escribe y lee. No quedan pasos de base para el Centro Legal.

## Pendiente para cerrar

- Pegar los dos SQL (tabla + RLS) en Supabase.
- Empujar y desplegar el API (orden nominal del usuario) para que la aceptación salga del
  dispositivo; hasta entonces la app guarda en local y reintenta.
- Prueba visual en los dos teléfonos: abrir ambos documentos desde Acerca, cambiar idioma,
  anclas del índice, modo oscuro y el aviso de aceptación.

## Pendiente de revisión jurídica humana

- Identidad registral del operador (razón social, NIF, domicilio) — no consta en el repositorio.
- Licencias aplicables a monedero/pagos en Guinea Ecuatorial y CEMAC.
- Adecuación GDPR / leyes nacionales africanas / EE. UU. / China por mercado.
- Nombres y contratos de encargados del tratamiento (Supabase, Render, Expo/EAS, Firebase,
  Twilio, Vercel, Groq, Apple/Google).
- Edad mínima definitiva y verificación de edad.
