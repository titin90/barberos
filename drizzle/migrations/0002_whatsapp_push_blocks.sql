-- Login por WhatsApp entrante, avisos push, bloques configurables y precio obligatorio.

-- El login por SMS se reemplaza: el cliente nos escribe por WhatsApp.
DROP TABLE otp_codes;

CREATE TABLE login_requests (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  -- Solo el navegador que inició el login conoce el secreto (va en una cookie).
  secret_hash text NOT NULL,
  -- Lo que el cliente envía por WhatsApp.
  token text NOT NULL UNIQUE CHECK (token ~ '^[A-HJ-NP-Z2-9]{6}$'),
  phone_e164 text CHECK (phone_e164 ~ '^\+569[0-9]{8}$'),
  verified_at timestamptz,
  consumed_at timestamptz,
  expires_at timestamptz NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  CHECK ((phone_e164 IS NULL) = (verified_at IS NULL)),
  CHECK (consumed_at IS NULL OR verified_at IS NOT NULL)
);

CREATE TABLE push_subscriptions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  endpoint text NOT NULL UNIQUE CHECK (endpoint ~ '^https://'),
  p256dh text NOT NULL,
  auth text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX push_subscriptions_user_idx ON push_subscriptions (user_id);

-- Un aviso por reserva y tipo: el programador puede correr dos veces sin duplicar.
CREATE TABLE notifications_sent (
  booking_id uuid NOT NULL REFERENCES bookings(id) ON DELETE CASCADE,
  kind text NOT NULL CHECK (kind IN ('reminder', 'ask_customer', 'ask_barber')),
  sent_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (booking_id, kind)
);

-- Cada barbero define cada cuánto parten sus horas y cuánto descanso deja entre clientes.
ALTER TABLE barbers
  ADD COLUMN slot_step_min smallint NOT NULL DEFAULT 20 CHECK (slot_step_min IN (5, 10, 15, 20, 30, 45, 60)),
  ADD COLUMN buffer_min smallint NOT NULL DEFAULT 0 CHECK (buffer_min BETWEEN 0 AND 60 AND buffer_min % 5 = 0);

-- El precio siempre es público (se paga en el local, pero se muestra).
ALTER TABLE services ALTER COLUMN price_clp SET NOT NULL;
ALTER TABLE services DROP CONSTRAINT services_price_clp_check;
ALTER TABLE services ADD CONSTRAINT services_price_clp_check CHECK (price_clp BETWEEN 1 AND 1000000);
