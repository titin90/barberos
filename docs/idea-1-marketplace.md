# Idea 1 — Marketplace de reputación y reservas para barberos

*Proyecto con el barbero como socio/curador. Documento vivo — última actualización: 12 sep 2026.*

## Concepto en una frase

Una app donde los barberos construyen reputación (certificación + reseñas), pero **solo pueden crecer si sus clientes reservan y pagan dentro de la app** — porque ahí es la única forma de dejar una reseña.

## El problema que resuelve

Un marketplace de belleza/barbería clásico (tipo directorio + reservas + comisión) tiene un defecto estructural: el cliente es leal a la persona, no a la plataforma. Encuentra a su barbero una vez a través de la app, y después reserva directo — la plataforma pierde la transacción y la comisión. Es la razón por la que AgendaPro y los grandes marketplaces internacionales (Booksy, Fresha, Squire) cobran comisión solo en la primera visita de un cliente nuevo, no en las recurrentes.

Esta idea busca resolverlo distinto: en vez de cobrar comisión y esperar lealtad, **hace que la reputación del barbero (su activo más valioso) dependa de seguir usando la app**, no solo de haberla usado una vez.

## Cómo funciona el loop

1. **El barbero se registra y sube su trabajo.** Portafolio de cortes (fotos/videos), sin reseñas ni calificación todavía — cold start típico de cualquier marketplace nuevo.
2. **Certificación curada.** Como no hay reseñas al inicio, el socio (el barbero con gran audiencia) revisa el portafolio y otorga un sello tipo "barbero certificado" — esto le da credibilidad inmediata sin depender de reseñas acumuladas.
3. **Reserva y pago dentro de la app.** El cliente agenda y paga el corte a través de la plataforma. Aquí es donde la app cobra su comisión.
4. **La reseña se desbloquea solo si el servicio se pagó en-app.** Regla dura: nadie puede calificar a un barbero si no reservó y pagó por la plataforma. Sin excepciones.
5. **Mini-contador de reseñas, no loyalty completo.** Beneficio simple para el cliente que participa: descuento en el siguiente corte por dejar reseña, corte gratis a la quinta reseña, etc. Deliberadamente liviano — no es el programa de fidelización (eso vive en la Idea 2).
6. **Resultado esperado:** el barbero, para crecer en visibilidad dentro de la app, tiene que empujar a sus propios clientes (incluso los que ya lo conocían de antes) a reservar por la plataforma. Es el mecanismo que fuerza el uso recurrente.

## Por qué esta versión es distinta a lo que se descartó antes

En una conversación anterior se desaconsejó construir esto como marketplace neutro con comisión por transacción, por dos motivos: (a) AgendaPro ya domina el descubrimiento de barberías/salones en Chile, y (b) el modelo de comisión por recompra es estructuralmente insostenible por desintermediación.

El punto (b) sigue siendo un riesgo real (ver abajo), pero el mecanismo de "reseña solo si pagaste en-app" es una corrección genuina que no estaba sobre la mesa antes — ata el *crecimiento del barbero* (no solo el ingreso de la plataforma) a seguir usando la app. Vale la pena intentarlo con este ajuste.

## Riesgos y preguntas abiertas

- **La desintermediación se debilita, no desaparece.** Un cliente que ya dejó 3-4 reseñas a su barbero de confianza tiene cada vez menos incentivo para seguir pagando comisión vía la app en lugar de escribirle directo por WhatsApp. Lo más probable es que la app termine usándose fuerte para clientes nuevos/descubrimiento y se abandone para clientes ya fidelizados — similar a cómo terminan operando Booksy/Fresha con su comisión solo en primera visita. No invalida la idea, pero conviene asumirlo desde el diseño (¿tiene sentido, a futuro, cobrar comisión más baja o nula en reservas repetidas del mismo cliente con el mismo barbero, para no incentivar la fuga?).
- **Cuello de botella de certificación manual.** Que una sola persona certifique barbero por barbero funciona para los primeros 20-50, pero no escala. Conviene, desde ya, convertir el criterio de certificación en una rúbrica simple y repetible (no dependiente 100% de su disponibilidad personal), o certificar en tandas periódicas.
- **Esto ya no es un MVP de semanas.** En el momento en que hay pago dentro de la app, se suma: pasarela de pago (Transbank / Mercado Pago / Flow en Chile), lógica de split de comisión, boletas (muchos barberos operan informal o con boleta de honorarios — hay que definir cómo se documenta cada transacción ante el SII), política de cancelación y no-show, y calendario de liquidación de pagos al barbero. Es un build de marketplace transaccional, con una superficie de riesgo (fraude, disputas, reembolsos) que la Idea 2 no tiene.
- **Cold start de reseñas al inicio.** Mientras la base de clientes que reserva en-app es chica, la app se ve "vacía" de reseñas incluso para barberos buenos — la certificación ayuda a cubrir ese vacío, pero solo si se emite rápido para los primeros barberos.

## Decisiones pendientes explícitas

- **% de comisión por reserva** — a definir, y si varía entre primera visita y visitas recurrentes.
- **Política de cancelación y no-show** — ¿quién asume el costo, hay algún cargo?
- **Pasarela de pago a integrar** — Transbank, Mercado Pago, Flow u otra; cada una tiene costos y tiempos de liquidación distintos.
- **Criterio de certificación** — qué se evalúa exactamente en el portafolio (técnica, variedad de cortes, calidad de foto) y cómo se documenta para que no dependa solo del juicio del barbero-socio.
- **Beneficio exacto del contador de reseñas** — monto/tipo de descuento por reseña, y qué se gana en la quinta (¿corte gratis completo, o un % de descuento mayor?).
- **Trato con el barbero-socio** — pendiente de la conversación anterior: definir si su rol de "certificador" es parte de su aporte como cofundador/advisor, y cómo se refleja en equity o compensación (ver notas de equity de la sesión anterior, aún aplican).

## Próximos pasos sugeridos

1. Validar con el barbero-socio si está dispuesto a certificar personalmente a los primeros 15-20 barberos (su cuello de botella real).
2. Elegir pasarela de pago y confirmar tiempos/costos de integración en Chile.
3. Definir el % de comisión y probarlo verbalmente con 2-3 barberos antes de programar nada — es el punto donde más fácil se cae un acuerdo.
4. Escribir la rúbrica de certificación como documento aparte, para que no viva solo en la cabeza del barbero-socio.
