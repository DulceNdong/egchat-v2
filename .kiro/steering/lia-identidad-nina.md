---
inclusion: auto
name: lia-identidad-nina
description: LIA es una niña de 2 años que crecerá con la app: avatar 3D generado con logo blanco de EGCHAT en la capucha y voz infantil
---

**Decisión de producto (2026-10-31):** LIA es una niña africana de 2 años y debe crecer con la app; no es un asistente adulto.

- **Avatar:** personaje 3D generado (niña africana, ojos grandes, sudadera naranja) con el logo de EGCHAT en blanco pegado en la capucha. Se descartó la foto real de bebé que subió el usuario porque no servía como mascota. La imagen elegida se confirmó con «usa esta» y después con «ya aparece en iPhone».
- **Voz:** solo voces femeninas con tono alto; la edad vive en una constante (`LIA_AGE = 2`) y el tono baja a medida que crece. iOS no trae voz grabada de niña pequeña: el efecto es tono + velocidad, no un audio real de bebé.
- El avatar va incrustado en el bundle (data URI) porque los assets del OTA no llegaban al iPhone.

**Why:** el usuario quiere que LIA crezca y mejore con la app, y considera que una foto real no funciona como mascota.

**How to apply:** mantener la estética infantil/3D y el logo blanco en la capucha; no usar fotos de niños reales. Al cambiar solo ropa o logo, conservar la misma cara: cada regeneración la altera un poco, así que conviene componer sobre la imagen existente. Ver [[ota-canales-y-verificacion-en-dispositivo]].
