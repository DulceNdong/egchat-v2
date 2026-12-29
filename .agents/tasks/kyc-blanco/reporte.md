# Informe: pantalla en blanco en /company/login y /company/home (KYC dashboard)

Fecha: 2026-12-09. Servidor: `vite preview` (PID 36356) sobre
`Desktop/EGCHAT_NATIVA/kyc-dashboard/dist`, puerto 8090.

## Causa raíz

**Bucle de redirección en la guarda de entidad `Dw` del bundle.** La ruta `/company`
está protegida con `entities:["OUR_COMPANY"]` exclusivamente. El fallback de la guarda,
para cualquier entidad distinta de `BANGE`, manda a `/company/home`; al llegar allí la
misma guarda vuelve a fallar y vuelve a navegar a `/company/home` → navegación infinita
sobre la misma ruta → React desmonta el árbol y queda solo el portal del Toaster
(`len=143`, `data-rht-toaster`): pantalla en blanco. Reproducido de forma
determinista en jsdom sembrando un admin con entidad no-BANGE (EGCHAT / MONETIZACION /
ANIF) en `kyc_admin_user`.

Por qué le pasa al usuario: los admin reales de la base (semilla de la migración
`012_admin_monetizacion.sql`, y el DEFAULT de la tabla) tienen entity `EGCHAT` o
`MONETIZACION`, nunca `OUR_COMPANY`. Tras iniciar sesión con esas credenciales en el
portal company, el dashboard queda en blanco; el caso "no veo nada dentro de los
completados" de días atrás es la misma familia (rutas de listado) más abajo.

Descartado durante el diagnóstico:
- Base URL de axios: **correcta** (`T4="https://egchat-api-xlxj.onrender.com"`, `Te=at.create({baseURL:T4,...})`). No había nada que corregir ahí.
- Assets: `dist/index.html` referencia `/assets/index-A3sbbirz.js` y `/assets/index-Cno8Ekm8.css` con rutas absolutas; todos los chunks (7 ficheros de `dist/assets/`) responden 200 con `text/javascript`/`text/css`. Sin problema de base path.
- Sintaxis del bundle: `node --check` OK antes y después del parche.
- API: `POST /auth/admin/login` existe (400 `MISSING_FIELDS` con cuerpo vacío; 401 con credenciales malas), `GET /auth/admin/me` 401 sin token, `GET /admin/kyc/stats` y `/admin/kyc/pending` 401 sin token. CORS verificado con `Origin: http://localhost:8090` (preflight OPTIONS 204, `access-control-allow-origin` reflejado).
- Sin token, en Chrome headless limpio, /company/login renderizaba el formulario incluso ANTES del parche; el blanco aparecía con sesión iniciada (token+usuario en localStorage) por el bucle.

## Parche aplicado (solo `dist/assets/index-A3sbbirz.js`)

Dos cambios dentro de la función guarda `Dw` y el arbolado de rutas `gde`:

1. **Ampliar las entidades admitidas del portal company** (el usuario necesita entrar con
   los admin que existen, cuya entidad es EGCHAT/MONETIZACION):

```diff
- h.jsx(Dw,{entities:["OUR_COMPANY"]})
+ h.jsx(Dw,{entities:["OUR_COMPANY","EGCHAT","MONETIZACION"]})
```

2. **Romper el bucle**: si la guarda quiere redirigir a la ruta en la que ya está,
   mostrar pantalla informativa en vez de `<Navigate>` infinito:

```diff
  if(e&&!e.includes(r.entity)){
    const i=r.entity==="BANGE"?"/bange/queue":"/company/home";
-   return h.jsx(Xo,{to:i,replace:!0})
+   return a.pathname===i
+     ? h.jsx("div",{className:"flex h-screen flex-col items-center justify-center gap-3 p-8 text-center",role:"alert",
+         children:h.jsx("p",{className:"text-lg text-gray-700 dark:text-gray-200",
+           children:"Entidad "+r.entity+" no tiene acceso a esta seccion. Usa el portal correspondiente o contacta al administrador."})})
+     : h.jsx(Xo,{to:i,replace:!0})
  }
```

Con esto: entidad EGCHAT/MONETIZACION/OUR_COMPANY → dashboard company completo;
entidad BANGE → portal BANGE; entidad ANIF/REGULATOR → pantalla "Entidad ANIF no tiene
acceso…" (antes: blanco).

`dist/index.html` no necesitó cambios (rutas de assets correctas).
Backups junto a los originales:
`dist/assets/index-A3sbbirz.js.bak.kycblanco` (md5 6db0ee589a8df42645402229a110bba9)
y `dist/index.html.bak.kycblanco` (md5 814604f03bea3e1c8fcc65c128462100).

## Verificación

- `node --check` del bundle parcheado: OK (949.217 → 948.602 bytes).
- jsdom (con localStorage sembrado, entidad por entidad):
  - `/company/home` + entity EGCHAT: len 31.817, "EGChat Admin… Panel de Control… Total usuarios" (antes: 143, solo toaster).
  - `/company/home` + entity MONETIZACION: dashboard completo (antes: blanco).
  - `/company/home` + entity ANIF: pantalla "Entidad ANIF no tiene acceso a esta seccion" (antes: blanco).
  - `/company/login` con y sin token: formulario de login (2.242 bytes de DOM).
  - `/bange/queue` + entity BANGE: cola BANGE normal (sin regresión).
- Chrome headless (`--dump-dom`) sobre http://localhost:8090/company/login y /company/home: `#root` poblado con el formulario en ambos casos.
- `curl -s -o /dev/null -w "%{http_code}" https://egchat-api-xlxj.onrender.com/auth/admin/me` → **401** (ruta existe; no 404).
- Assets: los 8 ficheros de `/assets/` responden 200.

## Defectos relacionados (fuera del alcance de este parche, lado API)

El dashboard llama rutas AML que **no existen en xlxj** (404 medido):
`GET /aml/transactions/flagged`, `GET /aml/sar` (y derivadas). Por eso, aunque el
dashboard ya abra, las secciones AML/SAR saldrán vacías o con error de consulta.
También `/admin/kyc/` (listado de usuarios del portal company) no existe; el listado
de "completados" que echaba en falta el usuario depende de que el API exponga esa
lista (en `egchat-api-entrega` solo están `/admin/kyc/stats`, `/admin/kyc/pending` y
`/api/v1/admin/kyc/:id*`). Siguiente paso natural: añadir `/admin/kyc/users` (o su
equivalente `/api/v1`) en el API y desplegar.

Repro de diagnóstico: `.agents/tasks/kyc-blanco/repro.js` (jsdom; `ROUTE` y `TOKEN`
por entorno).
