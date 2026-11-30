# Idea 1 — Definiciones

*Documento vivo — 30 nov 2026 (sin pagos en la primera versión). Complementa a [idea-1-marketplace.md](idea-1-marketplace.md).*

Cada decisión tiene uno de tres estados:

- **Cerrada**: ya estaba decidida en la idea.
- **Propuesta**: la tomé yo para poder avanzar. El código la deja configurable y cambiarla es barato.
- **Falta (Tito)**: no se puede cerrar desde el código; hay que hablarla con el socio o con barberos.

## Alcance actual: sin pagos (decidido el 30-11-2026)

La primera versión **no cobra nada**: el cliente reserva, el barbero y el cliente confirman cada uno que hubo atención, y recién ahí se puede dejar la reseña. Pasarela, comisión, boletas y beneficios en plata quedan para una segunda etapa (las secciones 5 a 10 quedan como referencia).

La regla central se mantiene, adaptada: **solo reseña quien reservó por la app y tiene la atención confirmada por los dos lados**.

## Resumen

| # | Tema | Estado | Valor actual |
|---|---|---|---|
| 1 | Reseña solo con reserva en la app y atención confirmada por ambos | Cerrada | — |
| 2 | Certificación curada por el socio | Cerrada (el criterio está propuesto) | Rúbrica abajo |
| 3 | Contador de reseñas | Pospuesto | Su beneficio era en plata |
| 4 | Stack | Propuesta | El mismo de loyalty |
| 5-10 | Pagos, comisión, boletas, beneficio | **Pospuesto** | — |
| 8b | Cancelación, confirmación y faltas | Propuesta | Sección 8b |
| 11 | Antifraude de reseñas | Propuesta | Reglas abajo |
| 12 | Trato con el barbero-socio | **Falta (Tito)** | — |
| 13 | Nombre de marca e identidad | **Falta (Tito)** | — |
| 14 | Alcance geográfico del piloto | **Falta (Tito)** | Propuesto: Santiago |

## 8b. Reserva sin pago — propuesta

**Cancelar:** ambos pueden cancelar hasta la hora de la cita. Si el cliente cancela con menos de 24 h de anticipación, cuenta como falta suya. Si cancela el barbero, cuenta como falta del barbero.

**Confirmar:** desde la hora de la cita, cada uno marca una sola vez (no se puede corregir después de ver la marca del otro):

- el barbero, dentro de las 48 h siguientes al término: "vino" o "no vino";
- el cliente, dentro de los 7 días siguientes: "me atendió" o "no me atendió".

| Barbero | Cliente | Resultado | Reseña | Falta |
|---|---|---|---|---|
| Vino | Me atendió | Completada | Sí | — |
| Vino | No me atendió | En disputa | No | — (queda para revisión) |
| No vino | Me atendió | En disputa | No | — |
| No vino | No me atendió, o no marca | No-show | No | Cliente |
| No marca | No me atendió | Barbero ausente | No | Barbero |
| Vino | No marca | Sin confirmar | No | — |
| No marca | No marca | Sin marcar | No | — |

En la app, la confirmación del cliente y la reseña son el mismo paso: "¿Te atendió Juan? Sí → deja tu reseña". La reseña se habilita cuando confirma también el barbero.

**Faltas:** 3 en 90 días. Al barbero le bajan el ranking y le quitan el sello; el cliente no puede reservar hasta que tenga menos de 3 en la ventana.

## Decisiones tomadas al construir la primera versión (30-11-2026)

Todas son propuestas: se cambian sin drama.

| Tema | Decisión |
|---|---|
| Formato | PWA (sitio web instalable), no app de tienda |
| Nombre provisorio | **Filo** (el filo de la navaja). El definitivo y el dominio, más adelante |
| Publicación | Más adelante. Al principio, costo casi cero |
| Identidad | Verde botella, papel frío, latón para el sello, rojo del poste para avisos y el ticket |
| Entrar | **WhatsApp al revés** (decidido con Tito, sin costo): el cliente nos envía un mensaje con un código de 6 caracteres y el remitente queda como su teléfono verificado. Recibir mensajes no se cobra y no respondemos. Necesita un número de WhatsApp Business conectado a Meta |
| Avisos | **Push del navegador** (gratis): recordatorio 3 h antes, "¿te atendieron?" 15 min después del término, y al barbero: reserva nueva, cancelación y "¿vino?". En iPhone solo con la app agregada a inicio |
| Horas | **Cada barbero elige** cada cuánto parten (5 a 60 min, por defecto 20) y un descanso opcional entre clientes (0 a 60 min). El servicio ocupa su duración: con pasos de 20, un corte de 40 a las 17:20 ocupa 17:20 y 17:40. Mínimo 1 hora de anticipación, hasta 30 días |
| Horario del barbero | Hasta 2 tramos por día + bloqueos puntuales (día completo o rango) |
| Reservas por cliente | **Una sola hora futura a la vez**, con cualquier barbero (decidido con Tito) |
| Publicar perfil | Exige al menos 1 servicio, horario y 3 fotos |
| Postular al sello | 12 fotos; si lo rechazan, 60 días para volver a postular |
| Fotos | Máximo 30 por barbero; se achican en el teléfono antes de subir |
| Precio | **Obligatorio y siempre público**; se paga en el local (decidido con Tito) |
| Reseñas públicas | Solo el primer nombre del cliente |
| Disputas | Se listan en el panel de revisión; no generan reseña ni falta |
| Directorio | Primero sin faltas, después certificados, después nota y número de clientes |

## 4. Stack — propuesta

Next.js + TypeScript estricto, Postgres con RLS, Drizzle y Zod, igual que `~/Herd/loyalty`. Así se reutilizan los patrones (multi-tenant, auth por cookie firmada, tests de aislamiento) y en el futuro las dos ideas pueden compartir base de clientes si se decide.

## 5. Pasarela — propuesta: Mercado Pago en modo marketplace

Cada barbero conecta **su propia cuenta de Mercado Pago** (OAuth). El cliente paga y Mercado Pago reparte en la misma transacción: el neto va al barbero y la comisión (`marketplace_fee`) a la plataforma.

Por qué no las otras:

- **Transbank (Webpay Mall)**: cada barbero necesita su propio código de comercio. Un barbero informal no lo tiene ni lo va a sacar.
- **Flow**: no reparte el pago. La plataforma recaudaría la plata del barbero y tendría que liquidarle después, lo que la convierte en intermediaria de fondos (riesgo regulatorio, conciliación y reclamos por plata retenida).
- **Mercado Pago**: el barbero abre su cuenta en minutos con su RUT personal, y la plata nunca pasa por nuestra cuenta.

**Por verificar** antes de integrar: que el split de Checkout Pro esté disponible para cuentas chilenas (MLC), sus costos y el plazo de liberación del dinero.

## 6. Comisión — propuesta

| Caso | Comisión |
|---|---|
| Primera reserva de ese cliente con ese barbero | 10% |
| Reservas siguientes con el mismo barbero | 3% |
| Mínimo por reserva | $500 |

La comisión recurrente baja a propósito. Su función no es dar plata: es que la fuga a WhatsApp no valga la pena por $300. El riesgo principal de la idea es la desintermediación, y una comisión plana del 10% la incentiva.

**Falta (Tito):** probar los números de palabra con 2-3 barberos antes de lanzar.

## 7. Cuándo se cobra — propuesta

Se cobra el **100% al reservar**. Un abono complica tres cosas: la regla de "solo reseña si pagaste en la app" (¿cuenta haber pagado solo el abono?), la comisión y la cancelación.

## 8. Cancelación y no-show — propuesta

| Situación | Cliente recupera | Barbero recibe | Plataforma |
|---|---|---|---|
| Cliente cancela con ≥ 24 h de anticipación | 100% | 0 | Devuelve su comisión |
| Cliente cancela con < 24 h | 50% | 50% menos la comisión | Comisión sobre ese 50% |
| Cliente no llega (no-show) | 0 | 100% menos la comisión | Comisión completa |
| Barbero cancela o no atiende | 100% | 0 | Devuelve su comisión y anota una falta al barbero |

- **No-show**: lo marca el barbero hasta 2 h después de la hora de la cita. El cliente puede disputarlo dentro de 48 h.
- **Faltas del barbero**: 3 en 90 días lo bajan en el ranking y le quitan el sello hasta la siguiente revisión.
- **Reserva no marcada**: si el barbero no marca nada, queda como completada 12 h después de la hora de término.

## 9. Beneficio por reseñas — Falta (Tito)

Propuesta:

- La **primera reseña a cada barbero** da **$1.000 de crédito**, usable con cualquier barbero.
- **Cada 5 reseñas** (5.ª, 10.ª, …) se suman **$5.000 de crédito**.

**Hallazgo al programarlo:** con el pago dividido, la plataforma solo puede financiar un descuento con su propia comisión de esa reserva. Más allá de eso, el descuento le baja el neto al barbero. Por eso el crédito se consume **hasta el monto de la comisión** y el resto queda para la próxima reserva (`applyCredit`). En un corte de $16.000 eso es $1.600 en la primera visita y $500 en las recurrentes, así que el beneficio se siente de a poco.

Por eso la "quinta reseña = 50% de descuento" de la idea original no cabe sin que la pague el barbero. Opciones:

- (a) Se queda así: crédito de a poco, sin costo para nadie más que la plataforma.
- (b) El barbero financia el premio de la quinta como herramienta de fidelización propia (opcional, configurable por barbero).
- (c) La plataforma le transfiere aparte al barbero la diferencia. Sería un pago por fuera del split: vuelve la conciliación.

Hoy el código usa (a).

## 10. Boletas y SII — propuesta, validar con un contador

Con el split, la venta del corte es del barbero: él emite su boleta (o boleta de honorarios) al cliente por el total. La plataforma emite **factura o boleta por su comisión** al barbero, por el servicio de intermediación. No se documenta como si la plataforma vendiera el corte.

## 11. Antifraude de reseñas — propuesta

Sin pago, inflarse es gratis: un barbero crea cuentas falsas, se reserva y confirma él mismo. Las defensas:

- **Teléfono verificado** (código por SMS o WhatsApp) para reservar. Es el costo real de cada cuenta falsa.
- Una reseña por reserva, dentro de los 14 días posteriores a la cita, solo con resultado `completed`.
- El cliente no puede tener el mismo teléfono que el barbero.
- **En el ranking pesa más la variedad que el volumen**: la puntuación promedia **una nota por cliente** (la última), no una por reserva. Diez reseñas del mismo cliente valen lo mismo que una.
- Se muestran ambos números: "4,8 · 37 clientes".

## 2. Rúbrica de certificación — propuesta

Se evalúan **12 fotos o videos** del portafolio, en 4 criterios con nota de 1 a 3:

| Criterio | 1 | 2 | 3 |
|---|---|---|---|
| Técnica (degradados, líneas, simetría) | Saltos visibles | Limpio | Impecable de cerca |
| Variedad (estilos, tipos de pelo, barba) | Un solo estilo | 2-3 estilos | 4 o más estilos |
| Terminación (contornos, nuca, barba) | Descuidada | Correcta | Detallista |
| Presentación (foto, luz, ángulos) | No se ve el trabajo | Se ve | Muestra frente, perfil y nuca |

- **Certificado**: 9 puntos o más, sin ningún criterio en 1.
- **Rechazado**: puede volver a postular en 60 días.
- **Vigencia**: el sello se revisa cada 12 meses o al acumular 3 faltas.
- **Validez del portafolio**: el barbero declara que el trabajo es suyo. Si se descubre que no, sale de la plataforma.

Con esta rúbrica, el socio certifica en tandas de ~15 minutos por barbero, y más adelante pueden certificar otros barberos ya certificados con su misma pauta.

## 12. Trato con el barbero-socio — Falta (Tito)

Por definir: si certificar es parte de su aporte como cofundador, cuánta equity o compensación le corresponde, y si se compromete a certificar a los primeros 15-20.

## 13-14. Marca y piloto — Falta (Tito)

Nombre de la marca, identidad visual (¿compartida con loyalty?) y ciudad o comuna del piloto.
