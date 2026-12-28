# Reglas de Firebase

> **Estado: desplegadas el 27/12/2026.** Lo que cambie en
> `mcm-app/database.rules.json` se despliega solo al entrar en `main`. El proyecto
> es `mcmappconsolacion` y del despliegue se encarga
> `mcm-app/scripts/reglas-firebase.mjs`.

## El botón: desplegar, comprobar o volver atrás

1. Abre [**Reglas de Firebase**](https://github.com/mcmespana/mcmapp/actions/workflows/deploy-firebase-rules.yml)
   en GitHub.
2. Pulsa **Run workflow**, elige **desplegar** y vuelve a pulsar **Run workflow**.
3. Espera unos dos minutos.
   - **Desplegar en verde**: están puestas y funcionan.
   - **En rojo**: no ha cambiado nada, se han vuelto a poner solas las de antes.

«Vigilar una hora» sigue sola después. Si a alguien se le deniega algo que
necesita, GitHub manda un correo, pero las reglas se quedan puestas: volver a
las de antes lo decide una persona con el botón.

**Si aun así algo va raro**: el mismo botón con **volver**. Tarda unos segundos.

**Ya no hace falta pulsar «desplegar».** Cada cambio de las reglas que entra en
`main` se prueba y se despliega solo, y cada noche se comprueba que siguen
puestas. Solo se usa para volver a ponerlas después de un «volver».

### Para no perder «Usuarios» en el panel (una vez, opcional)

Todo lo demás del panel funciona igual. Usuarios necesita una clave en Vercel:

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
cosa sale en rojo y avisa, sin tocar las reglas. **Una ruta que deba quedar
cerrada y que alguna app antigua siga pidiendo se añade ahí**, o avisará siempre.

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
| Desplegadas y comprobadas en producción (27/12/2026) | ✅ hecho |
| Login de Google en todo el panel, para apagar las banderas | 🔒 decisión D2 |

Riesgos y filosofía de las reglas: `docs/SEGURIDAD.md`. Contexto largo:
`docs/planes/PLAN_INTEGRACIONES.md` §"Integración D".

---

## 8. Intercambios del pañuelo

La regla de `/panueloTrades/<código>`
(`docs/planes/PLAN_PANUELO_INTERCAMBIOS.md`) va dentro del fichero, con un
comentario que explica cada rama. No hay que pegar nada en la consola.

### Qué hace la regla, en cristiano

- Solo quien ha iniciado sesión (Google/Apple) puede leer un intercambio, y
  solo si sabe su código: la lista entera no la puede leer nadie.
- Lo abre quien ofrece su pieza, y nadie puede cambiar después qué pieza
  ofreció ni cuándo caduca.
- Lo contesta otra persona, una sola vez y antes de que caduque (10 min).
- Lo acepta solo quien lo abrió. Cualquiera de los dos puede echarse atrás
  antes de aceptar. Un tercero no puede tocar nada.
- Lo borra quien lo abrió, o cualquiera cuando lleva más de un día caducado.

La prueba buena es la de dos móviles del plan (§7): un tercero intentando
reescribir la pieza ofrecida tiene que fallar.
