---
inclusion: auto
name: push-mobile-dispara-vercel-y-otro-backend
description: Empujar la rama mobile dispara un workflow que publica Vercel y rsync-a server/ a un segundo repo de backend; el PAT sin scope workflow rechaza pushes que tocan .github
---

**Why:** Pushing `mobile` en `DulceNdong/egchat-v2` dispara `.github/workflows/deploy-mobile-web.yml` (trigger `on: push: branches:[mobile]`, se dispara con cualquier fichero): hace `rsync --delete server/ → repo DulceNdong/egchat-api` y push a su `main` (un **segundo** backend, distinto del `egchat-api` de egchat-v2 que despliega Render), y además `npx vercel --prod`. No lanza EAS.

**How to apply:** antes de empujar `mobile`, avisar del alcance (Vercel producción + reescritura de otro repo) y pedir OK explícito. El PAT guardado en macOS no tiene scope `workflow`, así que si algún commit local toca `.github/workflows/*` el push se rechaza con «refusing to allow a Personal Access Token to create or update workflow … without `workflow` scope»; hay que quitar ese commit de la línea (rebase/cherry-pick del trabajo propio sobre `origin/mobile`) o pedir un token con scope. El API vivo en `egchat-api-xlxj.onrender.com` se actualiza solo con push a `main` de egchat-v2 (auto-deploy), sin tocar `mobile`. **Comprobación que hace seguro el push (ejecutada el 2026-11-03):** el workflow `sync-backend` hace `git checkout --submodules: true` y luego `rsync -av --delete server/ api-repo/`, así que el riesgo real es que el gitmodule `server` no resuelva y se suba un árbol vacío que borre el backend. Se verifica en dos segundos: `git ls-tree mobile server` (pin) contra `git ls-remote https://github.com/DulceNdong/egchat-api.git main`. En `mobile` el pin es `c73c2971…`, que **es exactamente el `main`** de ese repo, así que el rsync sale sin cambios y el workflow no escribe nada. Con esa comprobación hecha, se empujó `mobile` (57f2effd → 844a79a2 → d6c3fc37) y el `main` de `DulceNdong/egchat-api` siguió intacto. Si el pin y el main difieren, ahí sí hay que avisar antes de empujar.

Relacionado con [[topologia-backend-y-builds]], [[build-testflight-bloqueada-credenciales]], [[eas-build-workspace-mechanics]], [[ota-canales-y-verificacion-en-dispositivo]] y [[rotacion-claves-expuestas]].

**Identificado el 2026-11-03 (Render API):** el "segundo backend" es el servicio
`mi-native-egchat-api` (`srv-d7s79atckfvc73agl9b0`) en `https://chat2-0x2c.onrender.com`, rama
`main`, auto-deploy. Su `/health` responde `{status,timestamp}` sin `commit` (código distinto del
de `xlxj`) y sobrevivió al corte de claves: una ruta pública que consulta la base devolvió 200,
así que su credencial de Supabase no era la legacy. El token que usa el job de sync vive como
secret `EGCHAT_API_SYNC_TOKEN`; el mismo tipo de `ghp_…` está embebido en la URL de remoto de
`Desktop/EGCHAT_NATIVA/egchat-v2/.git` y `temp-deploy-clean/.git`, así que al rotarlo hay que
actualizar ese secret o el sync se cae.

**Empujado y verificado el 2026-11-04 (FF `72a0df01..3542f123`, por orden nominal del usuario
«empuja mobile a 3542f123»). Lo que de verdad pasó:** la corrida `Deploy App + Backend (Vercel + Render)`
terminó **success** y **el sync no escribió nada** — el tip de `DulceNdong/egchat-api` siguió siendo
`c73c2971` (2-nov) porque el pin del `server` es idéntico en `main` y en `mobile` (`git ls-tree <sha> server`
→ `c73c2971` en ambos) y `/health` de xlxj se quedó en su commit de `main`. O sea: **empujar `mobile` NO
redespliega la API mientras `server` no cambie; lo único que toca producción es el `npx vercel --prod` de la
web**. El workflow `.github/workflows/deploy.yml` sale en rojo en `mobile` **también antes** del push (fallaba
igual en `72a0df01`), así que ese rojo es preexistente y no se le puede achacar al empujón.
**No hay `gh` en este Mac** (`gh: orden no encontrada`): los runs se leen con
`curl https://api.github.com/repos/DulceNdong/egchat-v2/actions/runs?branch=mobile&per_page=N` y el estado del
backend con `curl .../repos/DulceNdong/egchat-api/commits?per_page=2` (ambos públicos, sin token).
