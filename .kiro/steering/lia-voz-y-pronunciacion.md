---
inclusion: auto
name: lia-voz-y-pronunciacion
description: Cómo debe sonar LIA («E G chat» desde el 2026-11-10, XAF como «cefas») y cómo se fija el idioma de la conversación
---

**Pronunciación (corregida el 2026-11-10):** el 09-11 pidió «que lo pronuncie entero» y se aplicó «egchat» en
minúsculas; el 10-11 lo cambió: «lia debe pronuciar bien EGCHAT, como E.G. CHAT» — primero las dos letras y
luego la palabra. En `prepareSpeech`, antes de `Speech.speak`:

- `out.replace(/\bE\s?G\s?-?\s?CHAT\b/gi, 'E G chat')` y un segundo `\bEGCHAT\b/gi → 'E G chat'`.
  Las letras sueltas hacen que el sintetizador las lea una a una; «chat» en minúsculas para que no lo deletree.
- **XAF/XOF/FCFA/CFA/XFA → «cefas»** en los cuatro idiomas (sin cambios).
- **La manía no se reproduce en el Mac:** `say` dio audio byte a byte idéntico para «EGCHAT» y «egchat»
  (0.58 s), así que la prueba local no valida nada; la única prueba es el iPhone.
- «Que suene solo esa palabra con acento inglés» sigue descartado: expo-speech exigiría partir la locución.

**Entrega de esa corrección:** OTA **`e13a6227-18a9-4c1e-a502-9b3762ad2e6f`** (iOS
`01a1c4b0-8864-7410-ad3d-8fd8782e0fa5`) en `6ec282e1`/canal `testflight`, mensaje «LIA: EGCHAT suena E G
chat», publicada el 10-11. El `main.jsbundle` embebido de la build 145 **no** la lleva (grep = 0): llega solo
por OTA y hace falta un arranque con red.

**Deriva de idioma (el usuario en español recibía portugués):** el prompt del sistema se fija con una línea
de idioma obligatorio escrita **en el idioma destino** + regla de no cambiar a mitad; además hay un guardia
en servidor que puntúa stopwords y diacríticos y **reescribe una vez** (temperatura 0, 20 s) si la respuesta
está claramente en otro idioma. Medido con Groq real el 09-11: PT pedido en `es` → reescrito a español;
español pedido en `fr` → reescrito a francés; español correcto → intacto; textos <60 caracteres no se tocan.

**Why:** las tres cosas las pidió él de forma explícita tras oír a LIA cambiar de idioma y deletrear la marca.

**How to apply:** tocar `prepareSpeech`/`speakMessage` solo sabiendo que la verificación es en dispositivo;
si vuelve la deriva o el deletreo, pedir la frase exacta y el aparato antes de mover umbrales. Ver
[[lia-identidad-nina]], [[lia-groq-modelos]] y [[ota-canales-y-verificacion-en-dispositivo]].
