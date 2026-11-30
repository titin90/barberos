# CLAUDE.md — barberos (Idea 1)

Marketplace de reputación y reservas para barberos. La reseña solo existe si la reserva se hizo en la app y el barbero y el cliente confirmaron la atención. **La primera versión no tiene pagos.**

Contexto: [docs/idea-1-marketplace.md](docs/idea-1-marketplace.md) (qué y por qué) y [docs/definiciones.md](docs/definiciones.md) (decisiones cerradas, propuestas y pendientes). Stack y convenciones heredadas de `~/Herd/loyalty`.

## Reglas

1. **Sin pagos en esta versión.** No agregar montos, comisión ni pasarela sin que Tito lo pida (el diseño está en docs/definiciones.md, secciones 5-10).
2. **Reseña solo con resultado `completed`** (barbero y cliente confirman la atención): `reviewEligibility` es la única puerta. Sin excepciones ni reseñas "importadas".
3. **Cada confirmación se marca una sola vez.** Si se pudiera cambiar, uno corregiría la suya después de ver la del otro.
4. **El ranking promedia una nota por cliente**, no una por reserva (`barberRating`).
5. `/lib/domain` es lógica pura, sin red ni base de datos; cobertura exhaustiva en `tests/domain`.
6. Minimización de datos (Ley 21.719): el cliente da nombre y teléfono, nada más.

## Idioma

Código, tablas y rutas en inglés. Interfaz en español de Chile. Comentarios, commits y documentación en español.

## Comandos

```bash
pnpm test        # dominio
pnpm typecheck
```
