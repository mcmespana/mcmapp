# Lecturas para seguir creciendo (Contigo)

Una estantería de libros recomendados, abierta. Idea de Ade (noviembre de
2026): «una sección de libros recomendados y algún comentario».

- **Dónde**: abajo en la portada de Contigo (balda horizontal con las
  portadas) y en su pantalla propia (`app/(tabs)/contigo/lecturas.tsx`), con la
  ficha de cada libro (`lectura.tsx?id=`) y el formulario
  (`proponer-lectura.tsx`).
- **Dos niveles**:
  - **Estantería del MCM**: lo recomendado, bien visible (portadas grandes).
  - **Propuestas que nos llegan**: lo que propone la gente, más discreto.

## Quién puede qué

| Quién | Qué |
| --- | --- |
| Cualquiera, sin sesión | Ver todo |
| Con sesión | Proponer un libro (sale **al momento** en propuestas), «me gusta», «lo he leído» |
| Quien lo propuso | Editarlo o quitarlo **mientras sea propuesta** |
| Administradores de la app (`users/<uid>/isAdmin`) | Editar, quitar, **subir a la estantería** y devolver a propuestas, desde la propia ficha |

No hay moderación previa: sale de inmediato y luego se confirma subiéndolo.

**Subir a la estantería** abre el formulario para retocar la reseña antes. Al
subirlo deja de ser «propuesto por Ade» y pasa a «Recomendado por el MCM»; si
la reseña la escribió alguien, sale en pequeño: «Reseña de Ade». El admin puede
cambiar esa firma.

## Proponer

Un buscador rellena título, autor, portada y enlace (Google Books y, de
reserva, Open Library; solo se manda lo que la persona escribe). Si no
aparece, se escribe a mano. Sin portada, se pinta una «de tela» con el título
(cinco telas de encuadernación, `BOOK_COVERS` en `components/contigo/theme.ts`).
La reseña («¿Por qué lo recomiendas?») es opcional, hasta 1.500 caracteres.
La firma es el nombre de pila del perfil o de la cuenta.

## Datos (`/recursos`)

```
recursos/
  updatedAt                    marca de cambio (la toca quien escribe)
  items/<id>                   la ficha
    tipo: 'libro'
    titulo, autor?, portada? (https), enlace? (https), resena?, resenaPor?
    estado: 'propuesta' | 'oficial'
    propuestoPor: { uid, nombre }
    createdAt, updatedAt?, promovidoAt?
  reacciones/<id>/<uid>        { gusta?: true, hecho?: true }
```

- Lectura pública. Reglas en `database.rules.json` (bloque `recursos`) y su
  contrato en `__tests__/databaseRules.test.ts`; la gemela en TS del `.write`
  de `items` está en `__tests__/helpers/rulesEngine.ts`. **Hasta que se
  desplieguen las reglas** (pendiente general, `docs/SEGURIDAD.md`), la base
  no impone estos permisos: la app solo enseña los botones a quien los tiene
  (`canEdit`, misma lógica).
- La app se **suscribe** al nodo (`hooks/useRecursos.ts`): un «me gusta» o una
  subida a la estantería se ve al momento en todos los móviles. Copia en
  AsyncStorage para pintar sin red.
- Modelo y validación: `utils/recursos.ts` (`__tests__/recursos.test.ts`).

## Abierto a otros recursos

Cada ficha lleva `tipo`, y lo que depende del tipo (nombre, icono, «lo he
leído» / «la he visto») sale de `RECURSO_TIPOS`. Para añadir películas o
series: un tipo nuevo ahí, aceptarlo en `parseRecurso`, un selector de tipo en
el formulario (y su buscador) y, si hace falta, una pestaña por tipo en la
pantalla. Las reglas no cambian. Hoy solo hay libros.

## Pendiente / ideas

- Gestión desde el panel (hoy se hace todo desde la app).
- Filtrar por tema o edad («para jóvenes», «para monitores»).
- Avisar a quien propuso cuando su libro sube a la estantería.
