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

Para entrar, el cliente nos manda un WhatsApp con un código (ver abajo). En local no hay WhatsApp: la pantalla de entrar trae **Simular envío**, donde se escribe el celular. Cuentas del seed:

| Rol | Celular |
|---|---|
| Admin (revisa el sello) | 9 1111 1111 |
| Cliente con cita por reseñar | 9 8100 0000 |
| Barbero (Nico Fades) | 9 7200 0000 |

## Entrar por WhatsApp (sin costo)

1. El cliente toca "Entrar con WhatsApp". Se le abre WhatsApp con "Entrar a Filo: K7Q2MX" escrito, dirigido a nuestro número.
2. Lo envía. Meta nos avisa en `/api/whatsapp/webhook` y el remitente queda como teléfono verificado.
3. La pantalla, que pregunta cada 2 segundos, lo deja entrar.

Recibir mensajes no tiene costo y no respondemos nada. Para activarlo: crear una app en Meta for Developers con WhatsApp, un número que no esté en la app normal de WhatsApp, configurar el webhook con `WHATSAPP_VERIFY_TOKEN`, suscribir el campo `messages` y llenar las variables de `.env.example`.

## Avisos (sin costo)

Push del navegador con llaves VAPID (`npx web-push generate-vapid-keys`). Los avisos al momento (reserva nueva, cancelación) salen solos; los programados (recordatorio, "¿te atendieron?", "¿vino?") los manda `/api/cron/notify`, que hay que llamar cada ~10 minutos con `Authorization: Bearer $CRON_SECRET` (cron-job.org o GitHub Actions, ambos gratis). En iPhone solo funcionan con la app agregada a inicio.

## Pruebas

```bash
pnpm test               # dominio: reglas de reserva, confirmación, reseñas, horas, zona horaria
pnpm test:integration   # restricciones de la base (no se pisan horas, una reseña por cita)
pnpm typecheck && pnpm lint
# recorrido completo en navegador, contra la app corriendo:
pnpm build && LOGIN_DEV_SIMULATE=1 PORT=3100 pnpm start
BASE_URL=http://localhost:3100 pnpm tsx scripts/e2e.mts   # capturas en /tmp/filo-shots
```

## Qué hay

| Quién | Pantallas |
|---|---|
| Cualquiera | Directorio con filtro por comuna, perfil del barbero (fotos, servicios, reseñas, sello) |
| Cliente | Entrar por WhatsApp, elegir servicio, día y hora, reservar (una hora a la vez), cancelar, confirmar atención, reseñar, ver sus faltas, activar avisos |
| Barbero | Crear perfil, servicios con precio, horario semanal (2 tramos por día), cada cuánto parten sus horas y descanso entre clientes, bloqueos, fotos, publicar, agenda de 7 días, marcar "vino / no vino", cancelar, postular al sello, activar avisos |
| Admin | Revisar postulaciones con la rúbrica, ver citas en disputa |

## Falta para lanzar

1. Número de WhatsApp Business y app de Meta (gratis), para el login.
2. Hosting y programador de avisos. Al principio, costo casi cero: Vercel Hobby + Neon free + cron-job.org.
3. Las fotos están en la base (bytea); con más de unos cientos de barberos conviene moverlas a un almacenamiento de archivos.
4. Nombre, dominio e identidad definitivos.
