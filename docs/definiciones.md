# Idea 1 — Definiciones

*Documento vivo — 30 nov 2026. Complementa a [idea-1-marketplace.md](idea-1-marketplace.md).*

Cada decisión tiene uno de tres estados:

- **Cerrada**: ya estaba decidida en la idea.
- **Propuesta**: la tomé yo para poder avanzar. El código la deja configurable y cambiarla es barato.
- **Falta (Tito)**: no se puede cerrar desde el código; hay que hablarla con el socio o con barberos.

## Resumen

| # | Tema | Estado | Valor actual |
|---|---|---|---|
| 1 | Reseña solo con reserva pagada en la app | Cerrada | — |
| 2 | Certificación curada por el socio | Cerrada (el criterio está propuesto) | Rúbrica abajo |
| 3 | Contador de reseñas liviano | Cerrada (los montos están propuestos) | Crédito; se consume hasta el monto de la comisión |
| 4 | Stack | Propuesta | El mismo de loyalty |
| 5 | Pasarela y flujo del dinero | Propuesta | Mercado Pago marketplace (split) |
| 6 | Comisión | Propuesta / **Falta (Tito)** | 10% en la primera visita, 3% en las recurrentes |
| 7 | Cuándo se cobra | Propuesta | 100% al reservar |
| 8 | Cancelación y no-show | Propuesta | Tabla abajo |
| 9 | Quién financia el beneficio de reseñas | **Falta (Tito)** | Propuesto: la plataforma, desde la comisión |
| 10 | Boletas / SII | Propuesta (validar con contador) | Cada uno documenta lo suyo |
| 11 | Antifraude de reseñas | Propuesta | Reglas abajo |
| 12 | Trato con el barbero-socio | **Falta (Tito)** | — |
| 13 | Nombre de marca e identidad | **Falta (Tito)** | — |
| 14 | Alcance geográfico del piloto | **Falta (Tito)** | Propuesto: Santiago |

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

El riesgo nuevo de "reseña solo si pagaste" es que comprar reseñas se vuelve barato: un barbero se reserva a sí mismo con una cuenta falsa y paga solo la comisión.

- Una reseña por reserva, dentro de los 14 días posteriores a la cita.
- La reserva tiene que estar `completed` (no cancelada, no no-show, no en disputa).
- El pagador no puede ser el barbero (se compara la cuenta de Mercado Pago del pagador y el teléfono).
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
