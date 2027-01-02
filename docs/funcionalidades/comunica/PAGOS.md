# Pagos (Comunica)

## 1. Qué es

«¿Qué debo, de qué y cómo lo pago?». Lista de pagos en tres bloques (Pendiente de pagar, Se cobrará por domiciliación, Pagado; más «Otros»), la ficha de cada pago y el pago con tarjeta dentro de la app, con la pasarela del banco en una hoja propia.

## 2. Quién lo ve

- **El dinero es de quien paga.** Viéndose a sí mismo, todo lo que paga (con «Para Lucía»); viendo a un hijo, solo lo de ese hijo.
- Es la única sección que ve el familiar a secas (`guardian`), bajo el título «Tus pagos». `member` y `child` ven todo el área.
- Un `pid` ajeno da 403 (nunca 404).
- Todo exige conexión. Sin conexión y sin lo de esta sesión: «Necesitas conexión…».
- Sin datos del pagador, `missing_payer_data` lleva a «Completar mis datos».

## 3. Pantallas y rutas (`mcm-app/app/(tabs)/comunica/pagos/`)

| Ruta | Qué enseña | Componente |
|---|---|---|
| `pagos/` (`nota`: `pagado` o `error`) | Los bloques de pagos; chip «Comprobando el pago» mientras el banco confirma | `pagos/PaymentsScreen`, `PaymentCard` |
| `pagos/[id]` | Importe, medio, tipo, cuenta enmascarada, concepto, referencia; si se devolvió, por qué y qué hacer | `pagos/PaymentDetailScreen` |
| `pagos/pagar` (`pago=<id>` o `inscripcion=<id>`) | Resumen «Pagar 35,00 €», «Pagar otra cantidad» y resultado | `pagos/PayScreen`, `PaymentResult` |
| (hoja sobre `pagar`) | WebView del banco | `pagos/CardGatewaySheet` (`SimulatedGateway` solo con el servidor falso) |
| `pagos/forma` | **Forma de pago** (12/12/2026): domiciliación, transferencia o Bizum, y la cuenta y el titular para domiciliar. Se llega desde la fila «Forma de pago» al final de Pagos y desde «Cambiar la cuenta» del alta con cuenta guardada | `pagos/PayAccountScreen` |

`usePayLink` lleva a `pagar` desde una inscripción: con pago pendiente `?pago=`, sin compromiso `?inscripcion=`.

## 4. Datos

| Método y ruta | Uso |
|---|---|
| `GET /v1/profiles/:pid/payments` | Lista (`status`, `method`, `canPayByCard`, `confirmingSince`; `instalment`, «Plazo 1 de 3», si va a plazos) |
| `GET …/payments/:id` | Ficha; el IBAN solo como `accountMasked` |
| `GET …/card-checkout?payment= \| ?registration=` | `payable: true` con concepto e importe, o `false` (`not_payable`, `missing_payer_data`, `nothing_to_pay`). Solo lee |
| `POST …/card-attempts` | Crea el intento (`amountCents ≥ 100`, `channel`) → `launchUrl` de un solo uso (10 min) y `returnUrlPrefix` |
| `GET` / `PUT …/payment-method` | Forma de pago de **quien ha entrado** (también viendo a un hijo: `forName`). La cuenta, solo tapada (`ibanMasked`). Con un IBAN escrito, el servidor lo lleva a lo domiciliado que aún no se ha cobrado; lo que ya va en remesa, no (`inProgress`). Errores `invalid_iban` (módulo 97 o fuera de SEPA) e `invalid_holder` |
| `POST …/card-attempts/:id/check` | El servidor devuelve `started`, `confirming`, `paid`, `failed` o `abandoned` |

- **Nada de Pagos se guarda en el móvil** (`persist: false`): importes, conceptos, cuenta enmascarada ni correo del pagador. Solo memoria de la sesión.
- A disco van únicamente los intentos en curso (id, perfil, origen, hora), sin importes (`readDrawer/writeDrawer`, cajón `payattempt`): una lista, uno por intento, para que un segundo pago no tape el primero. Cada uno se borra al saber cómo acabó, al día y al salir. Si la app se cerró a mitad de un pago, Pagos los comprueba y dice una vez cómo acabó; con varios, manda el cobrado y el que espera al banco sigue guardado.
- Nada de esto va por la cola de escrituras: son llamadas directas con conexión. Importes en céntimos.

## 5. Reglas que no se rompen

- **La app no recoge datos de tarjeta**: el pago ocurre en la página del banco (Redsys) en una hoja con WebView sin JavaScript inyectado ni lectura de mensajes, en incógnito y sin cookies compartidas.
- **La app nunca concluye «pagado» por su cuenta**: el estado lo decide siempre el servidor leyendo el cobro del CRM («KO pero el CRM dice pagado» es pagado; «OK pero sin cobrar» es `confirming`). La vuelta `ok`/`ko` solo se anota.
- Nunca un donativo: `pagar` sin `pago` ni `inscripcion` no pinta nada.
- «Pagar otra cantidad»: mínimo 1 €, coma o punto, sin tope; más del doble pide confirmar. Es un descuento, no un pago parcial: lo que no se paga no queda pendiente.
- El botón repite el importe y no se puede pulsar dos veces. Mientras el banco confirma, ni la lista ni la ficha ofrecen pagar.
- Cerrar la hoja a medias pide confirmación. Si no carga en 20 s: «Reintentar» (intento nuevo) o «Abrir en el navegador». Un esquema no `http(s)` (app del banco, Bizum) se abre fuera.
- `simulated: true` solo lo devuelve el servidor falso; con el de verdad es un fallo y no se pinta.
- Tiendas (Apple 3.1.3(e), Google Play): se cobra un servicio físico consumido fuera de la app, nunca contenido digital ni suscripciones. Antes de enviar a revisión, ver [`PAGOS-TIENDAS.md`](../../planes/area-nativa/PAGOS-TIENDAS.md). El pago con tarjeta del servidor está apagado por defecto (variables `MW_FORM_SECRET`, `MW_CARD_FORM_URL`, `MW_PUBLIC_URL`).

## 6. Ficheros clave y tests

- `mcm-app/components/comunica/pagos/`, `hooks/comunica/usePayments.ts`, `usePayLink.ts`.
- `utils/comunica/{payments,cardAttempt}.ts` (la máquina de estados del intento, los tiempos de confirmación y los textos del resultado).
- Falso: `services/comunica/fake/profilePayments.ts`.
- Tests: `paymentsLogic`, `paymentsScreen`, `profilePaymentsFake`, `adopcionPagos`.

## 7. Relacionados

- [INSCRIPCIONES.md](INSCRIPCIONES.md)
- Contrato: [`../../contratos/COMUNICA_API.md`](../../contratos/COMUNICA_API.md) («Familias: pagos y pagar con tarjeta»)
- Plan: [`15-pagos.md`](../../planes/area-nativa/15-pagos.md); tiendas: [`PAGOS-TIENDAS.md`](../../planes/area-nativa/PAGOS-TIENDAS.md)
