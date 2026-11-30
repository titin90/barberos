# Filo (nombre provisorio)

Marketplace de barberos: el cliente reserva hora, barbero y cliente confirman la atención y recién ahí se puede dejar reseña. Es una app web progresiva (PWA): se usa desde el navegador y se instala en el celular sin pasar por las tiendas.

Sin pagos en esta versión. Decisiones y pendientes en [docs/definiciones.md](docs/definiciones.md).

## Correr en local

Requiere Node 24, pnpm y Postgres 17.

```bash
pnpm install
cp .env.example .env            # completar DATABASE_URL, SESSION_SECRET y ADMIN_PHONES
createdb barberos && createdb barberos_test
pnpm db:migrate
DATABASE_URL=postgresql://…/barberos_test pnpm db:migrate
pnpm seed                       # datos de prueba (borra todo; solo base local)
pnpm dev                        # http://localhost:3000
```

Fuera de producción, el código de acceso aparece en pantalla y en la consola. Cuentas del seed:

| Rol | Celular |
|---|---|
| Admin (revisa el sello) | 9 1111 1111 |
| Cliente con cita por reseñar | 9 8100 0000 |
| Barbero (Nico Fades) | 9 7200 0000 |

## Pruebas

```bash
pnpm test               # dominio: reglas de reserva, confirmación, reseñas, horas, zona horaria
pnpm test:integration   # restricciones de la base (no se pisan horas, una reseña por cita)
pnpm typecheck && pnpm lint
# recorrido completo en navegador, contra la app corriendo:
pnpm build && OTP_SHOW_ON_SCREEN=1 PORT=3100 pnpm start
BASE_URL=http://localhost:3100 pnpm tsx scripts/e2e.mts   # capturas en /tmp/filo-shots
```

## Qué hay

| Quién | Pantallas |
|---|---|
| Cualquiera | Directorio con filtro por comuna, perfil del barbero (fotos, servicios, reseñas, sello) |
| Cliente | Entrar con celular y código, elegir servicio, día y hora, reservar, cancelar, confirmar atención, reseñar, ver sus faltas |
| Barbero | Crear perfil, servicios, horario semanal (2 tramos por día), bloqueos, fotos, publicar, agenda de 7 días, marcar "vino / no vino", cancelar, postular al sello |
| Admin | Revisar postulaciones con la rúbrica, ver citas en disputa |

## Falta para lanzar

1. **Envío del código por SMS o WhatsApp** (`lib/auth/sender.ts`). Hoy en producción no envía nada.
2. **Límite de códigos por IP**, además del límite por teléfono, para que nadie gaste SMS en masa.
3. **Avisos**: recordatorio de la cita y "¿te atendieron?" al cliente. Sin ellos, muchos no van a volver a confirmar.
4. **Hosting**: Vercel + Postgres administrado (Neon o Supabase). Las fotos están en la base (bytea); con más de unos cientos de barberos conviene moverlas a un almacenamiento de archivos.
5. Nombre, dominio e identidad definitivos.
