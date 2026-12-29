---
inclusion: auto
name: distribucion-ios-solo-testflight
description: Regla del proyecto — toda distribución de iOS pasa por TestFlight; prohibido el perfil development de EAS (enlace + UDID)
---

El 2026-11-03, al plantearle que existía un perfil `development` de EAS (`distribution: internal`,
canal `development`, instalado por enlace con los UDID dados de alta en el portal), respondió
**«todo debe pasar por TestFlight»**.

**Why:** gestiona a los probadores desde TestFlight; el carril de desarrollo obligaría a registrar
UDID de cada aparato y a repartir enlaces, y él no opera portales ni terminales
([[usuario-nivel-delegacion]]).

**Cómo aplicarlo:** la ruta única para llevar iOS a un iPhone es `eas build --profile testflight`
→ `eas submit` → asignación al grupo. No ofrecer builds `development` ni `production-device` como
atajo cuando un dispositivo no instala la app. Ese perfil también fija el canal de OTA
(`updateChannel: testflight`), así que updates y binario viajan juntos.

Cuando un iPhone no instale un build, comprobar en este orden: (1) si el build está asignado al
grupo externo —sin asignación es invisible aunque Apple lo tenga procesado, ver
[[eas-submit-testflight]]—, (2) requisitos del binario: el IPA del build 126 declara
`MinimumOSVersion 15.1`, `arm64`, `iPhoneOS` e `ITSAppUsesNonExemptEncryption = false` (o sea, no
hay cuestionario de exportación que bloquee), y (3) si el tester aceptó alguna vez la invitación
de TestFlight. Antes de proponer bajar el target de despliegue, recordar que toca Podfile y
`pbxproj` y gasta una build nueva.
