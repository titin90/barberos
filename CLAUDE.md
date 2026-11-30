# CLAUDE.md — barberos (Idea 1)

Marketplace de reputación y reservas para barberos. La reseña solo existe si la reserva se hizo en la app y el barbero y el cliente confirmaron la atención. **La primera versión no tiene pagos.** Es una PWA (sitio web instalable), no una app nativa.

Contexto: [docs/idea-1-marketplace.md](docs/idea-1-marketplace.md) (qué y por qué), [docs/definiciones.md](docs/definiciones.md) (decisiones cerradas, propuestas y pendientes) y [README.md](README.md) (cómo correrlo).

## Reglas

1. **Sin pagos en esta versión.** No agregar cobro, comisión ni pasarela sin que Tito lo pida (el diseño está en docs/definiciones.md, secciones 5-10). El precio de los servicios es solo referencial.
2. **Reseña solo con resultado `completed`** (barbero y cliente confirman la atención): `reviewEligibility` es la única puerta. Sin excepciones ni reseñas "importadas".
3. **Cada confirmación se marca una sola vez.** Si se pudiera cambiar, uno corregiría la suya después de ver la del otro. Los UPDATE llevan `WHERE ... IS NULL`.
4. **El ranking promedia una nota por cliente**, no una por reserva (`barberRating`).
5. **Las horas reservables salen de la agenda real.** `createBookingAction` recalcula los slots y rechaza cualquier instante que no esté entre ellos; la restricción `EXCLUDE` de `bookings` es la última defensa contra reservas simultáneas.
6. **Toda acción verifica dueño**: el cliente solo toca sus reservas, el barbero solo las suyas.
7. **Horarios en UTC en la base, America/Santiago en pantalla** (`lib/domain/time.ts`).
8. `/lib/domain` es lógica pura, sin red ni base de datos; cobertura exhaustiva en `tests/domain`.
9. Minimización de datos (Ley 21.719): el cliente da nombre y teléfono, nada más. En reseñas públicas va solo el primer nombre.
10. Las migraciones SQL (`drizzle/migrations`) son la fuente de verdad; `lib/db/schema.ts` es su espejo tipado. Solo hacia adelante.
11. **Costo casi cero al inicio.** El login es por WhatsApp entrante (recibir es gratis; no respondemos) y los avisos son push del navegador. No agregar SMS, correos pagados ni mensajes de WhatsApp salientes sin que Tito lo pida.
12. **Un cliente, una hora futura a la vez.** Se controla dentro de una transacción que bloquea la fila del usuario.
13. **El precio del servicio es obligatorio y público.**

## Idioma

Código, tablas y rutas en inglés. Interfaz en español de Chile. Comentarios, commits y documentación en español.

## Sistema visual

Tokens en `app/globals.css`. Verde botella sobre papel frío; el latón solo para el sello de certificado; el rojo del poste solo para atención y para el borde del ticket de reserva. Una sola familia (Archivo), con ancho expandido en los títulos. Sin etiquetas en mayúsculas ni metadatos con puntos medios.
