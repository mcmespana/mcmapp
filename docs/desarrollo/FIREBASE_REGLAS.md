# Reglas de Firebase

> **Estado (26/12/2026): listas y probadas, sin desplegar.** Cuándo se despliegan
> lo decide el usuario. El fichero es `mcm-app/database.rules.json`, el proyecto
> es `mcmappconsolacion` y del despliegue se encarga
> `mcm-app/scripts/reglas-firebase.mjs`.

## Cómo se despliegan

1. Abre [**Reglas de Firebase**](https://github.com/mcmespana/mcmapp/actions/workflows/deploy-firebase-rules.yml)
   en GitHub.
2. Pulsa **Run workflow**, elige **desplegar** y vuelve a pulsar **Run workflow**.
3. Espera unos dos minutos.
   - **Desplegar en verde**: están puestas y funcionan.
   - **En rojo**: no ha cambiado nada, se han vuelto a poner solas las de antes.

«Vigilar una hora» sigue sola después. Si a alguien se le deniega algo que
necesita, vuelve a poner las de antes y GitHub manda un correo.

**Si aun así algo va raro**: el mismo botón con **volver**. Tarda unos segundos.

**Solo hace falta una vez.** Después, cada cambio de las reglas que entra en
`main` se prueba y se despliega solo, y cada noche se comprueba que siguen
puestas.

### Para no perder «Usuarios» en el panel (una vez, opcional)

Todo lo demás del panel funciona igual. Usuarios necesita una clave en Vercel;
se puede poner antes o después de desplegar:

1. [Consola de Firebase → Cuentas de servicio](https://console.firebase.google.com/project/mcmappconsolacion/settings/serviceaccounts/databasesecrets)
   → **Secretos de la base de datos** → **Mostrar** → copiar.
2. Vercel → proyecto **mcmpanel** → **Settings** → **Environment Variables** →
   nombre `FIREBASE_DB_SECRET`, valor lo copiado → **Save**.
3. **Deployments** → los tres puntos del último → **Redeploy**.

Usuarios pedirá entrar con Google, con una cuenta administradora de la app.

---

> **Lo que sigue es la parte técnica.** No hace falta para desplegar.

## 1. La idea en tres frases

El panel escribe con el SDK de cliente **sin autenticar**, y sus funciones
`api/` llaman por REST **sin token**. Unas reglas cerradas de verdad lo dejan
inservible, así que sus permisos no están repartidos por el fichero: cuelgan de
**dos banderas que viven en la propia base de datos**, en `/_config`.

Con las banderas en `true` el panel funciona exactamente igual que hoy. Cuando
tenga auth real, se ponen en `false` **desde la consola de Firebase, sin
desplegar reglas**.

Lo que **no** depende de banderas es lo privado de verdad: `/users` (el diario
de Contigo de cada persona) está cerrado y punto.

---

## 2. Las dos banderas

| Bandera | Qué abre | Cómo se apaga |
| --- | --- | --- |
| `_config/legacyPanelWrites` | Lo que el panel lee y escribe de contenido: `albums`, `calendars`, `songs`, `wordle`, `profileConfig`, `activities`, `jubileo`, `surveys`, `surveyReports` (listar/escribir; cada `surveyReports/<slug>` se lee sin bandera), `app`, `choirs`. También la lectura en bloque de las respuestas de encuestas. | Auth real en el panel (decisión D2) |
| `_config/legacyNotificationsOpen` | `pushTokens` (lectura de la raíz), `notifications` (escritura) y `scheduledNotifications` (ambas). Lo necesitan las funciones `api/` y el contador de destinatarios del composer. | `FIREBASE_DB_SECRET` en Vercel **y** que el panel deje de leer esos nodos desde el navegador |

`/_config` **no es legible ni escribible por ningún cliente**. Las reglas lo
leen con `root.child(...)`, que se evalúa en el servidor y no pasa por `.read`.
Solo se toca desde la consola de Firebase o con Admin SDK — nadie puede abrirse
los permisos a sí mismo.

### Lo que NO cubren las banderas

Esto deja de poderse en cuanto se despliegue, y no hay interruptor porque
abrirlo sería una fuga de datos personales:

- **Leer `/users` desde el navegador** (la sección Usuarios). Leer la lista de usuarios es leer, por
  cascada, `users/<uid>/contigo/{habits,bookmarks,revisions}`: el diario
  espiritual de cada persona. `.read` en RTDB **no se puede revocar más abajo**,
  así que no hay forma de enseñar solo el nombre y el email.

Por eso el panel la lee desde el servidor (`api/users.ts` en `mcmpanel`), con
`FIREBASE_DB_SECRET` y entrando con una cuenta administradora. Sin esa variable
sigue leyendo desde el navegador, y con las reglas puestas avisa del fallo con el
modal **ERROR DE REGLAS DE FIREBASE**. Nada más del panel se rompe.

El **contador de destinatarios del composer** (`/pushTokens` entero) sigue
funcionando mientras `legacyNotificationsOpen` esté encendida y se apaga con
ella: poder listar los tokens es poder mandar push a todo el mundo.

---

## 3. Qué se arregló en esta revisión

**Bugs que habrían roto la app** el día del despliegue:

| Path | Quién | Qué pasaba |
| --- | --- | --- |
| `activities/<ev>/evaluacion/updatedAt` | `EvaluacionScreen.tsx:77` | La app lo escribe al enviar una evaluación; solo había regla para `respuestas/$deviceId`. Sin `updatedAt` ningún dispositivo se entera de que hay respuestas nuevas |
| `jubileo/evaluacion/**` | mismo código con el evento legacy | No existía la regla |
| `__noop__/<slug>` | `EventHomeScreen.tsx` | Path inventado para las secciones sin nodo. Con reglas cerradas es un `PERMISSION_DENIED` por tarjeta renderizada. Se quitó el fetch (`useFirebaseData` ya acepta `null`) |
| `users/$uid/isAdmin` | — | **Escalada de privilegios**: el `.write` de `users/$uid` cascadeaba hasta `isAdmin`, así que cualquiera con sesión podía nombrarse admin (y abrirse el panel secreto del cantoral). Un `".write": false` debajo NO lo arregla — `.read`/`.write` cascadean y no se revocan. Ahora lo corta un `.validate`, que sí se evalúa en el path escrito |
| `playlistShares` / `choirSessions` | — | El `.validate` estaba en el padre (`hasChild('expiresAt')`). Los `update()` parciales no reevalúan el `.validate` de un ancestro, así que no validaba lo que parecía. Movido a la hoja |

**Fugas cerradas** (efectivas al apagar `legacyPanelWrites`):

- `surveys/<id>/respuestas` y `activities/<ev>/evaluacion/respuestas` ya no son
  legibles en bloque. Llevan `userName`, `userDelegation` y `userId`. Cada
  dispositivo lee la suya y nada más.
- La app tampoco se los descargaba por gusto: `useFirebaseData` hacía
  `get()` del nodo entero en la primera carga. Ahora pide siempre
  `updatedAt` / `hidden` / `data` por separado.

**El panel dejó de leer la raíz.** `JSONManager` hacía `onValue('/')`. Mientras
eso siguiera, las reglas no se podían cerrar de ninguna manera, porque conceder
`.read` en `/` es conceder `/users`. Ahora se suscribe a los 8 nodos que
gestiona. De paso deja de bajarse la base entera cada vez que un móvil manda su
heartbeat de `pushTokens`.

**Lo que faltaba el 26/12/2026** (habría roto cosas el día del despliegue):

| Path | Quién | Qué pasaba |
| --- | --- | --- |
| `tecnica/**` | MCM Cantoral, área técnica | No existía la regla (solo la de `montajes`, su ubicación antigua): inventario, montajes, mapeos, fallitos y aciertitos se quedaban sin leer ni guardar |
| `songs/cantoralConfig` | Panel, pestañas Navidad y Revisión | Lectura sí, escritura no: no se podía encender Navidad ni el modo revisión |
| `songs/version` | Editor web → MCM App 2.8 y Cantoral 1.2 | Nodo nuevo: sin escritura, las apps solo se enterarían de los cambios al volver a abrirse |

---

## 4. Cómo se comprueba que están bien

```bash
cd mcm-app
npx jest __tests__/databaseRules.test.ts   # rápido, evaluador propio
npm run test:reglas                        # el motor de Firebase (necesita Java 21)
node scripts/reglas-firebase.mjs comprobar # pregunta a Firebase, sin cambiar nada
```

`npm run test:reglas` arranca el emulador, ejecuta `scripts/probar-reglas.mjs`
(138 operaciones reales de las dos apps, el panel, el editor web y las versiones
antiguas, con datos con su forma) en los tres escenarios y después
`scripts/ensayar-despliegue.mjs` (el despliegue entero, con sus vueltas atrás).
Se niega a correr contra algo que no sea local. **Una ruta nueva se añade en los
dos primeros.**

**Segunda vuelta (26/12/2026).** Contra una copia con la forma de los datos
reales y las reglas puestas se abrieron las dos apps en web (135 pantallas) y el
panel (19), y se ejecutó el código de verdad de los servicios de las dos apps,
las funciones del panel y la nube del editor web. Lo único denegado sin querer
fue Usuarios. Firebase da por buenas las reglas (`dryRun`). No se ha probado en
móviles.

**Versiones antiguas.** El 26/12/2026 se ejecutó además el código de los
servicios de MCM App 2.0.0, 2.5.0, 2.5.1, 2.6.0, 2.7.0 y 2.7.1, y de Cantoral
1.0.0 y 1.1.0, contra el emulador: con las banderas encendidas no falla nada.
Con `legacyPanelWrites` **apagada**, MCM App 2.0.0 no abre por primera vez las
evaluaciones ni las encuestas (pedía el nodo entero) y la 2.5.0 o anterior avisa
de error al sugerir una canción (escribía `songs/updatedAt`). No la apagues
mientras queden móviles con esas versiones.

`__tests__/databaseRules.test.ts` evalúa el fichero de reglas contra el
inventario real de paths que tocan la app y el panel — cada caso dice de qué
fichero y línea sale. Comprueba tres escenarios: banderas puestas, banderas
apagadas y `/_config` sin sembrar.

El evaluador (`__tests__/helpers/rulesEngine.ts`) reimplementa la semántica de
RTDB que usamos: resolución del path (gana el nombre exacto sobre el `$comodín`),
cascada de `.read`/`.write` y el hecho de que `.validate` **no** cascadea. No
modela los `.validate` de forma (`isString()`, longitudes): para eso está
`npm run test:reglas`.

Si añades una expresión nueva al fichero de reglas, el evaluador **falla a
propósito** en vez de aprobarla en silencio.

---

## 5. Qué hace el despliegue por dentro

`scripts/reglas-firebase.mjs desplegar`, en este orden:

1. Firebase revisa las reglas sin publicarlas. Si no le valen, no se toca nada.
2. Guarda las que hay puestas en `/_config/reglas` (no lo lee ningún cliente).
3. Enciende las dos banderas si no existen. Una que ya esté, aunque sea en
   `false`, se respeta.
4. Publica y las vuelve a leer, para ver que son esas.
5. Prueba como un móvil y como el panel, sin llave: que se lee y se guarda lo
   que toca y que lo privado está cerrado.
6. Si falla algo desde el paso 4, devuelve las de antes y sale en rojo.

`vigilar` escucha una hora lo que se permite y lo que se deniega. Lo que es
normal que se deniegue está en `NORMALES`, dentro del script; cualquier otra
cosa hace volver atrás. **Una ruta que deba quedar cerrada y que alguna app
antigua siga pidiendo se añade ahí**, o el despliegue se deshará solo.

El workflow (`.github/workflows/deploy-firebase-rules.yml`):

| Cuándo | Qué hace |
| --- | --- |
| PR que toca las reglas | Emulador, ensayo del despliegue y `comprobar` |
| Fusión en `main` | Despliega, **solo si ya hubo un primer despliegue** |
| Cada noche | Las puestas son las del repo, están las banderas y se lee todo |
| Botón | `comprobar`, `desplegar` (solo desde `main`) o `volver` |

La llave es el secret `FIREBASE_SERVICE_ACCOUNT_JSON`, el mismo del scraper de
lecturas. Desde un terminal vale también `FIREBASE_DB_SECRET`.

**Ningún agente hace el primer despliegue sin que el usuario lo pida.** Cambiar
las reglas a mano en la consola hace fallar el repaso de la noche: el cambio va
al fichero.

---

## 6. Después: apagar las banderas

### 6.1 `legacyNotificationsOpen`

1. Poner `FIREBASE_DB_SECRET` en Vercel (arriba, «Para no perder Usuarios»).
2. Comprobar que se envía una notificación de prueba (los helpers REST ya
   mandan `?auth=` en cuanto la variable existe; sin ella se comportan como
   siempre).
3. Quitar del panel la lectura de `/pushTokens` y `/scheduledNotifications`
   desde el navegador (contador del composer y listado de programadas), o
   moverlas a una función `api/`.
4. Poner la bandera a `false` en la consola.

### 6.2 `legacyPanelWrites` — requiere la decisión D2

**Antes de apagarla**, además del login del panel:

- Que no queden móviles con MCM App 2.5.0 o anterior (§4).
- Que el editor web tenga una llave buena en Vercel (`FIREBASE_TOKEN`, proyecto
  del editor). Escribe desde el servidor `songs/version`, `songs/cantoralConfig`
  y las contraseñas del Cantoral (`_config/cantoral`); sin llave y con la bandera
  apagada, nada de eso llega a Firebase.

El login del panel es la decisión pendiente (D2). Dos caminos, sin cambios
desde la última revisión:

| | Cómo | A favor | En contra |
|---|---|---|---|
| **A. Firebase Auth en el panel** | Login con Google + allowlist. Ya existe la pieza: `users/<uid>/isAdmin`, que la app lee en `useAdminStatus`. Las reglas pasarían a `".write": "auth != null && root.child('users').child(auth.uid).child('isAdmin').val() === true"` | Modelo estándar; el panel sigue escribiendo directo; **arregla también el composer** | El login ya está hecho para Usuarios (`src/lib/usersApi.ts`); falta llevarlo al resto |
| **B. Todo por funciones `api/`** | El frontend pasa a solo lectura; cada escritura va a una función protegida | Reglas más simples: nadie escribe desde el navegador | Una función por cada tipo de escritura |

**Recomendación: A.** El login con Google y el flag `isAdmin` con su `.validate`
ya existen.

---

## 7. Resumen

| | Estado |
|---|---|
| Reglas completas y probadas | ✅ hecho |
| Despliegue automático, con vuelta atrás | ✅ hecho |
| Panel: deja de leer la raíz y avisa si se le deniega algo | ✅ hecho |
| Panel: Usuarios por servidor | ✅ hecho, falta `FIREBASE_DB_SECRET` en Vercel |
| **Pulsar «desplegar»** | ⏳ cuando diga el usuario |
| Login de Google en todo el panel, para apagar las banderas | 🔒 decisión D2 |

Riesgos y filosofía de las reglas: `docs/SEGURIDAD.md`. Contexto largo:
`docs/planes/PLAN_INTEGRACIONES.md` §"Integración D".

---

## 8. Intercambios del pañuelo: el bloque que se puede pegar a mano

> **Si se despliega el fichero entero, sáltate esta sección**: el bloque ya va
> dentro. Esto es para activar solo los intercambios antes de ese día. Con las
> reglas de hoy funcionan sin pegar nada, pero sin protección.

> Decisión del usuario (2026-11-16): **este bloque lo despliega el usuario a
> mano desde la consola**, sin esperar al despliegue completo de §5 (no
> depende de `/_config`).

Los intercambios del pañuelo (`/panueloTrades/<código>`,
`docs/planes/PLAN_PANUELO_INTERCAMBIOS.md`) necesitan su regla. **Sin ella, la
app no puede intercambiar**: al pulsar «Intercambiar» sale el aviso «Los
intercambios todavía no están activados en el servidor…», no un error raro. El
resto de la app no se entera.

### Qué hace la regla, en cristiano

- Solo quien ha iniciado sesión (Google/Apple) puede leer un intercambio, y
  solo si sabe su código: la lista entera no la puede leer nadie.
- Lo abre quien ofrece su pieza, y nadie puede cambiar después qué pieza
  ofreció ni cuándo caduca.
- Lo contesta otra persona, una sola vez y antes de que caduque (10 min).
- Lo acepta solo quien lo abrió. Cualquiera de los dos puede echarse atrás
  antes de aceptar. Un tercero no puede tocar nada.
- Lo borra quien lo abrió, o cualquiera cuando lleva más de un día caducado.

### Paso a paso (unos 5 minutos)

1. Entra en <https://console.firebase.google.com>, proyecto
   `mcmappconsolacion`.
2. Menú de la izquierda → **Realtime Database** → pestaña **Reglas**.
3. **Copia todo lo que hay** y guárdalo en un `.txt` (no hay botón de
   deshacer).
4. Busca la línea que dice `"rules": {` (casi arriba del todo). Pon el cursor
   **justo al final de esa línea**, pulsa Intro y pega el bloque de abajo
   **tal cual** (con la coma del final).
5. Si justo debajo de lo que has pegado no hay nada más que `}` (las reglas
   estaban vacías), **borra la última coma** del bloque.
6. Pulsa **Publicar**. Si la consola marca algo en rojo, no publica: suele ser
   una coma que falta o sobra. Revisa el paso 4/5 o vuelve a pegar lo que
   guardaste en el paso 3.

```json
"panueloTrades": {
  ".read": false,
  ".write": false,
  "$code": {
    ".read": "auth != null",
    ".write": "auth != null && (((!data.exists() || data.child('expiresAt').val() + 86400000 < now) && newData.child('offer/uid').val() === auth.uid && newData.child('status').val() === 'open' && !newData.child('answer').exists() && newData.child('expiresAt').val() <= now + 900000) || (data.exists() && !newData.exists() && (data.child('offer/uid').val() === auth.uid || data.child('expiresAt').val() + 86400000 < now)) || (data.exists() && newData.exists() && newData.child('offer/uid').val() === data.child('offer/uid').val() && newData.child('offer/itemId').val() === data.child('offer/itemId').val() && newData.child('expiresAt').val() === data.child('expiresAt').val() && ((data.child('status').val() === 'open' && newData.child('status').val() === 'proposed' && newData.child('answer/uid').val() === auth.uid && auth.uid !== data.child('offer/uid').val() && now < data.child('expiresAt').val()) || (data.child('status').val() === 'proposed' && newData.child('status').val() === 'accepted' && auth.uid === data.child('offer/uid').val() && newData.child('answer/uid').val() === data.child('answer/uid').val() && newData.child('answer/itemId').val() === data.child('answer/itemId').val()) || (newData.child('status').val() === 'cancelled' && (data.child('status').val() === 'open' || data.child('status').val() === 'proposed') && (auth.uid === data.child('offer/uid').val() || auth.uid === data.child('answer/uid').val())))))",
    ".validate": "$code.length === 6 && $code.matches(/^[A-HJKMNP-Z2-9]+$/) && newData.child('code').val() === $code && newData.hasChildren(['code', 'status', 'createdAt', 'expiresAt', 'offer']) && newData.child('createdAt').isNumber() && newData.child('expiresAt').isNumber()"
  }
},
```

> El mismo bloque está en `mcm-app/database.rules.json` (con un comentario
> que explica cada rama). Si alguien lo cambia allí, hay que volver a pegarlo
> aquí y en la consola: `__tests__/databaseRules.test.ts` vigila que el
> fichero y su copia de pruebas no se separen.

**Si en tus reglas actuales hay un `".read": true` o `".write": true` justo
debajo de `"rules": {`** (reglas abiertas, de prueba), el bloque no cierra
nada: en Firebase un permiso concedido arriba no se puede quitar más abajo.
Los intercambios funcionarán igual, pero sin la protección de arriba. Se
arregla el día que se despliegue el fichero entero (§5).

### Cómo comprobar que ha quedado bien (simulador de la consola)

En la misma pestaña **Reglas**, botón **Simulador de reglas** (Rules
Playground):

1. **Tipo**: `set`. **Ubicación**: `/panueloTrades/K7WQ4M`. Activa
   **Autenticado** con el proveedor que quieras y UID `ana`. **Datos**:

   ```json
   {
     "code": "K7WQ4M",
     "status": "open",
     "createdAt": 1800000000000,
     "expiresAt": 1800000600000,
     "offer": { "uid": "ana", "itemId": "pulsera-amistad" }
   }
   ```

   → **Denegado**, porque `expiresAt` tiene que ser «dentro de 10-15 minutos»
   y esa fecha es de 2027. Cambia los dos números por la hora de ahora en
   milisegundos (<https://currentmillis.com>) y ahora + 600000 → **Permitido**.
2. Lo mismo con UID `luis` (abrir a nombre de Ana) → **Denegado**.
3. Tipo `read`, la misma ubicación, **sin** autenticar → **Denegado**; Tipo
   `read` en `/panueloTrades` (la raíz) con UID `ana` → **Denegado**.

La prueba buena es la de dos móviles del plan (§7 de
`PLAN_PANUELO_INTERCAMBIOS.md`): un tercero intentando reescribir la pieza
ofrecida tiene que fallar.
