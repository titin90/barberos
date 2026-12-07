# Lanzamiento — Filo (provisorio)

Checklist para llevar el MVP a producción. Lo que falta hoy, y qué se necesita de cada paso.

## 1. Verificación del número (opcional, recomendada)

El login por defecto hoy es **por celular sin código**: cualquier persona puede entrar con cualquier número y las reseñas no son fiables. Para activar la verificación, el camino gratis es WhatsApp Business + Meta (o SMS):

1. Crear app en [Meta for Developers](https://developers.facebook.com/) con el producto **WhatsApp**.
2. Conectar un número de WhatsApp Business que **no** esté en la app normal de WhatsApp.
3. Configurar el webhook apuntando a `https://<dominio>/api/whatsapp/webhook` con:
   - `WHATSAPP_VERIFY_TOKEN` (eliges el valor; lo pegas en Meta),
   - suscribir el campo `messages`,
   - guardar el **app secret** de la app (`WHATSAPP_APP_SECRET`) para validar firmas.
4. Variables a cargar en producción (Vercel/Neon):
   - `WHATSAPP_NUMBER` — número del negocio, solo dígitos (`56912345678`),
   - `WHATSAPP_VERIFY_TOKEN`,
   - `WHATSAPP_APP_SECRET`.
5. No usar `LOGIN_DEV_SIMULATE=1` en producción (solo pruebas).

Si no se configura nada, la app entra por celular sin código y sigue funcionando; solo las reseñas dejan de ser fiables.

El webhook responde 200 siempre (salvo firma inválida) para que Meta no reintente en bucle.

## 2. Hosting (costo casi cero al inicio)

- **Vercel Hobby** — hosting del Next.js. Deploy desde el repo; el build es `next build`.
- **Neon free** — Postgres. Crear la base y cargar `DATABASE_URL`.
- **cron-job.org** — llamar cada ~10 min a `GET https://<dominio>/api/cron/notify` con header `Authorization: Bearer $CRON_SECRET`. También limpia las solicitudes de login vencidas.
- Alternativas gratis: GitHub Actions con `schedule` (el job corre cada 10 min con `cron: "*/10 * * * *"`).

Variables de producción: `DATABASE_URL`, `SESSION_SECRET`, `ADMIN_PHONES`, `NEXT_PUBLIC_VAPID_PUBLIC_KEY`, `VAPID_PRIVATE_KEY`, `VAPID_SUBJECT`, `CRON_SECRET`, `WHATSAPP_*`.

## 3. Base de datos

- `pnpm db:migrate` contra la base de producción (migraciones solo hacia adelante).
- Verificar que `barberos` no tenga datos de prueba antes de abrir al público.
- `pnpm seed` **nunca** contra producción (borra todo; solo local).

## 4. Fotos

Hoy las fotos viven en Postgres (bytea). OK hasta unos cientos de barberos. Con más, moverlas a storage (Vercel Blob / S3) y cambiar `lib/images.ts` y las rutas de `/api/photos/[id]`.

## 5. Marca y dominio

Nombre definitivo, dominio y identidad: pendiente de Tito (ver `definiciones.md`, sección 13). El manifest y el `<title>` se cambian en `app/manifest.ts`, `app/layout.tsx` y `app/icon.png`.

## 6. Pendiente de Tito

- [ ] Trato con el barbero-socio (sección 12 de `definiciones.md`).
- [ ] Marca y piloto geográfico (sección 14).
- [ ] Revisión de la app por Tito antes de abrir.
- [ ] Lanzar a los primeros barberos (pilot).
