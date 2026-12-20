# Comunica · Acceso, portada y delegaciones

## 1. Qué es

La puerta de la pestaña Comunica: entrar con la cuenta de la app, con un código de 6 cifras (por correo o DNI) o con el enlace del correo; la portada «Hoy» que se ve al entrar; el selector de delegación para quien colabora con varias; y las pantallas de apoyo (la web con sesión, el visor de archivos y la muestra de componentes). La pestaña es nativa para todos desde el 14/11/2026; la WebView antigua queda solo como vuelta atrás.

## 2. Quién lo ve

- **Sin sesión**: solo la pantalla «Entra en Comunica». Si el servidor cierra una sesión abierta (`revoked`), se avisa o, si la persona no había salido a propósito, se vuelve a entrar sola.
- **Con sesión**: la portada depende de los papeles de `Me.roles`. Si hay alguno de equipo (`monitor`, `coordination`, `accompaniment`, `TEAM_ROLES`) sale la portada del equipo con lo de familia debajo; si no (`member`, `guardian`), solo la de familia.
- **Coordinación y acompañamiento** ven además su bloque; sin esos papeles no sale (no se pide nada que dé 403).
- **Selector de delegación**: solo a quien tiene más de una en `Me.teamDelegations`. Una delegación que no es suya, `403 wrong_delegation`.
- **«¿A quién ves?»**: lo usan quienes tienen hijos vinculados (familiares).

## 3. Pantallas y rutas

| Ruta (`app/(tabs)/comunica/`) | Qué enseña | Componente |
|---|---|---|
| `index.tsx` | La puerta: legado, acceso o portada según modo y sesión | `ComunicaGate`, `AccessScreen`, `ComunicaHome` |
| (misma puerta, sin sesión) | Correo de la cuenta de la app con un botón «Entrar en Comunica», o formulario de código/DNI | `components/comunica/acceso/AccessScreen.tsx`, `AccountEntry.tsx`, `CodeRequestForm.tsx` |
| `acceso-codigo.tsx` | Seis casillas, «Volver a mandar» (cuenta atrás de 60 s), «¿No te llega? Entra con el DNI». Con `?link=` canjea el enlace del correo | `CodeScreen.tsx`, `CodeInput.tsx` |
| `acceso-elegir.tsx` | «¿Quién eres?»: el correo es de varias fichas | `ChooseScreen.tsx` |
| `perfiles.tsx` | «¿A quién ves?» / «¿A quién quieres apuntar?»: una tarjeta por hijo y la propia | `components/comunica/perfiles/ProfilesScreen.tsx` |
| `index.tsx` (portada) | Equipo: cola, eventos de hoy, atajo de lista, listas que faltan, otros grupos, Grupos y fichas, Resumen, Coordinación. Familia: saludo, secciones, «Tu perfil» | `components/comunica/pasar-lista/ComunicaHome.tsx`, `inicio/MemberHome.tsx` |
| `web.tsx` | Página del plugin con la sesión puesta (pase), o una página pública del dominio; sin nada, la WebView entera | `comun/LegacyWebScreen.tsx` |
| `archivo.tsx` | Visor de archivos a pantalla completa (lo comparten documentos y eventos) | `documentos/FileViewerScreen.tsx` |
| `muestra.tsx` | Todos los componentes del área en todos sus estados | `comun/ComponentSampler.tsx` |

El botón «Tu cuenta» (cabecera de la portada) lleva a `/comunica/yo` (ver [YO.md](YO.md)).

## 4. Datos

Endpoints: `POST /v1/auth/code`, `POST /v1/auth/verify` (código, DNI o `linkToken`, y `personId` si se eligió), `POST /v1/auth/app-account` (pase de la cuenta de la app), `POST /v1/auth/exchange`, `POST /v1/auth/refresh`, `POST /v1/auth/logout`, `GET /v1/me`, `GET /v1/me/profiles[?fresh=1]`, `POST /v1/web-pass` (pase de 2 minutos para la web). Portada del equipo: `GET /v1/groups`, `GET /v1/today`, `GET /v1/events`, `GET /v1/managed-events` (si `managesEvents`), planes de sesión (coordinación).

- **Se guarda en el móvil**: el token de refresco, en el llavero (`expo-secure-store`); el de acceso, solo en memoria. `me` y `myProfiles` (nombres de los propios hijos) se persisten y se borran al salir. La delegación de trabajo y a quién se ve se guardan por persona (no son secretos) y se borran al salir.
- **No se guarda**: el correo o DNI y los nombres de «¿Quién eres?» van **en memoria** (`handoff.ts`, llave opaca `?k=`), nunca en la URL; el pase de la web se consume una vez y no se registra.
- **Cola de escrituras**: la portada vacía la cola al abrirse (`useFlushOutboxOnMount`). Cada escritura de equipo guarda la delegación con la que se hizo y sube con ella aunque luego se cambie el selector.
- **Cabecera `X-Comunica-Delegation`** en las peticiones de equipo; no la llevan `/v1/auth/…`, `/v1/me/monitor`, `/v1/me/documents`, `/v1/devices`, `/v1/profiles/…` ni `/v1/web-pass`.

## 5. Reglas que no se rompen

- **Se dice si el correo o el DNI no existe** (decisión del 31/10/2026, como la web): `no_match` → aviso con el correo tecleado y la tarjeta del DNI; `no_email` → escribir a la oficina (desde el 20/12/2026 solo si **ni la ficha ni su madre, padre o tutor/a vigentes** tienen correo: con el DNI de un hijo sin correo, el middleware manda el acceso al buzón de la familia y se entra en la ficha del familiar; **si la familia tiene varios correos distintos, la pantalla pregunta «¿A qué correo te lo mando?»** con los correos tapados antes de mandar nada: `canChoose` y `pick` de `POST /v1/auth/code`, `MailChoices` en `CodeRequestForm.tsx`, y el reenvío del código va al mismo correo); `too_many_misses` → sin DNI; `crm_unavailable` **nunca** se presenta como «no existe».
- Sin contraseña ni token permanente: solo código, DNI o enlace `acceso_app` (distinto del `acceso_magico` de WordPress).
- No se entra sin pulsar, salvo sesión revocada por el servidor sin salida voluntaria.
- El refresco rota en cada uso; uno reutilizado revoca la sesión. Un 401 refresca una vez y repite.
- Sin conexión y con sesión guardada se entra con lo guardado; sin sesión, hace falta conexión.
- **Delegación de la ficha** (`Me.delegation`) manda en lo personal; la de trabajo, en lo de equipo. Las lecturas van siempre con la de trabajo, las escrituras con la suya. Coordinación y acompañamiento solo valen en su delegación.
- Un enlace o aviso a un grupo de otra de tus delegaciones cambia el selector a la suya.
- Quien trabaja con varias: en el cuerpo de un componente, `areaKeyIn(key, useWorkingDelegation())` (el compilador de React memoriza `areaKey`).
- Enrutador (`utils/comunica/router.ts`): `global.comunicaNativa` `off` → legado; `solo-alpha` → nativa solo con el Laboratorio; resto (incluido `alpha`) → nativa. Sin `EXPO_PUBLIC_COMUNICA_API`, siempre legado.
- Pantalla de equipo y familia en una sola portada: lo del equipo se enseña siempre, también viendo a un hijo.
- A quien es solo familiar con varios hijos y no ha elegido nunca, un enlace de familia le lleva primero a `perfiles` con el destino.

## 6. Ficheros clave y tests

`components/comunica/acceso/`, `comun/ComunicaAreaProvider.tsx`, `comun/DelegationSwitcher.tsx`, `hooks/comunica/useDelegation.ts`, `useActiveProfile.tsx`, `useComunicaMode.ts`, `services/comunica/session.ts`, `delegation.ts`, `appAccount.ts`, `legacy.ts`, `links.ts`, `utils/comunica/router.ts`, `profiles.ts`.

Tests (`__tests__/comunica/`): `accessScreen`, `accessAccount`, `codeInput`, `session`, `appAccount`, `delegations`, `linkSwitch`, `links`, `activeProfile`, `profiles`, `profilesFake`, `gate`, `areaProvider`, `areaProviderColdLink`, `familyScreens`, `areaComponents`.

## 7. Relacionados

[02-acceso](../../planes/area-nativa/02-acceso.md), [10-enrutador-enlaces-y-legado](../../planes/area-nativa/10-enrutador-enlaces-y-legado.md), [11-portada-y-perfiles](../../planes/area-nativa/11-portada-y-perfiles.md), [17-varias-delegaciones](../../planes/area-nativa/17-varias-delegaciones.md), [ESTADO](../../planes/area-nativa/ESTADO.md), [COMUNICA_API](../../contratos/COMUNICA_API.md) (§Acceso, §Varias delegaciones).
