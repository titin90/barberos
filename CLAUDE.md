# CLAUDE.md — barberos (Idea 1)

Marketplace de reputación y reservas para barberos. La reseña solo existe si la reserva se pagó en la app.

Contexto: [docs/idea-1-marketplace.md](docs/idea-1-marketplace.md) (qué y por qué) y [docs/definiciones.md](docs/definiciones.md) (decisiones cerradas, propuestas y pendientes). Stack y convenciones heredadas de `~/Herd/loyalty`.

## Reglas

1. **Plata en CLP enteros**, porcentajes en puntos base. Nunca `float` para montos.
2. **La plata nunca pasa por la cuenta de la plataforma.** Mercado Pago divide el pago: el neto va al barbero y la comisión es nuestro `marketplace_fee`. Si una feature exige recaudar y liquidar después, detente y pregunta.
3. **La tasa de comisión se fija al crear la reserva** (`rateBps`) y no se recalcula.
4. **Reseña solo con reserva `completed`**: `reviewEligibility` es la única puerta. Sin excepciones ni reseñas "importadas".
5. **El ranking promedia una nota por cliente**, no una por reserva (`barberRating`).
6. **Los créditos solo salen de la comisión de la plataforma**, nunca del neto del barbero (`applyCredit`).
7. `/lib/domain` es lógica pura, sin red ni base de datos; cobertura exhaustiva en `tests/domain`.
8. Minimización de datos (Ley 21.719): el cliente da nombre y teléfono, nada más.

## Idioma

Código, tablas y rutas en inglés. Interfaz en español de Chile. Comentarios, commits y documentación en español.

## Comandos

```bash
pnpm test        # dominio
pnpm typecheck
```
