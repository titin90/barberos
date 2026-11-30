-- Esquema inicial. Sin pagos: ver docs/definiciones.md.
CREATE EXTENSION IF NOT EXISTS btree_gist;
CREATE EXTENSION IF NOT EXISTS pgcrypto;

CREATE TABLE users (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  phone_e164 text NOT NULL UNIQUE CHECK (phone_e164 ~ '^\+569[0-9]{8}$'),
  name text CHECK (char_length(name) BETWEEN 1 AND 60),
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE otp_codes (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  phone_e164 text NOT NULL,
  code_hash text NOT NULL,
  attempts int NOT NULL DEFAULT 0,
  expires_at timestamptz NOT NULL,
  consumed_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX otp_codes_phone_idx ON otp_codes (phone_e164, created_at DESC);

CREATE TABLE barbers (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL UNIQUE REFERENCES users(id),
  slug text NOT NULL UNIQUE CHECK (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$' AND char_length(slug) BETWEEN 3 AND 40),
  display_name text NOT NULL CHECK (char_length(display_name) BETWEEN 2 AND 60),
  bio text NOT NULL DEFAULT '' CHECK (char_length(bio) <= 500),
  commune text NOT NULL CHECK (char_length(commune) BETWEEN 2 AND 60),
  address text NOT NULL DEFAULT '' CHECK (char_length(address) <= 120),
  instagram text NOT NULL DEFAULT '' CHECK (instagram ~ '^[A-Za-z0-9._]{0,30}$'),
  published boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE services (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  barber_id uuid NOT NULL REFERENCES barbers(id) ON DELETE CASCADE,
  name text NOT NULL CHECK (char_length(name) BETWEEN 2 AND 60),
  duration_min int NOT NULL CHECK (duration_min BETWEEN 15 AND 240 AND duration_min % 5 = 0),
  -- Referencial: se paga en el local, la app no cobra.
  price_clp int CHECK (price_clp BETWEEN 0 AND 1000000),
  active boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX services_barber_idx ON services (barber_id);

CREATE TABLE availability_rules (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  barber_id uuid NOT NULL REFERENCES barbers(id) ON DELETE CASCADE,
  weekday smallint NOT NULL CHECK (weekday BETWEEN 0 AND 6),
  start_min smallint NOT NULL CHECK (start_min BETWEEN 0 AND 1439),
  end_min smallint NOT NULL CHECK (end_min BETWEEN 1 AND 1440),
  CHECK (start_min < end_min)
);
CREATE INDEX availability_rules_barber_idx ON availability_rules (barber_id, weekday);

CREATE TABLE time_off (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  barber_id uuid NOT NULL REFERENCES barbers(id) ON DELETE CASCADE,
  starts_at timestamptz NOT NULL,
  ends_at timestamptz NOT NULL,
  note text NOT NULL DEFAULT '' CHECK (char_length(note) <= 80),
  CHECK (starts_at < ends_at)
);
CREATE INDEX time_off_barber_idx ON time_off (barber_id, starts_at);

CREATE TABLE portfolio_items (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  barber_id uuid NOT NULL REFERENCES barbers(id) ON DELETE CASCADE,
  mime text NOT NULL CHECK (mime IN ('image/jpeg', 'image/webp', 'image/png')),
  bytes bytea NOT NULL CHECK (octet_length(bytes) <= 1500000),
  caption text NOT NULL DEFAULT '' CHECK (char_length(caption) <= 80),
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX portfolio_items_barber_idx ON portfolio_items (barber_id, created_at DESC);

CREATE TABLE certification_applications (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  barber_id uuid NOT NULL REFERENCES barbers(id) ON DELETE CASCADE,
  status text NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'certified', 'rejected')),
  scores jsonb,
  notes text NOT NULL DEFAULT '' CHECK (char_length(notes) <= 1000),
  reviewed_by uuid REFERENCES users(id),
  reviewed_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  CHECK ((status = 'pending') = (reviewed_at IS NULL))
);
CREATE UNIQUE INDEX certification_one_pending ON certification_applications (barber_id) WHERE status = 'pending';

CREATE TABLE bookings (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  barber_id uuid NOT NULL REFERENCES barbers(id),
  customer_id uuid NOT NULL REFERENCES users(id),
  service_id uuid REFERENCES services(id) ON DELETE SET NULL,
  service_name text NOT NULL,
  starts_at timestamptz NOT NULL,
  ends_at timestamptz NOT NULL,
  status text NOT NULL DEFAULT 'booked' CHECK (status IN ('booked', 'cancelled_by_customer', 'cancelled_by_barber')),
  cancelled_late boolean NOT NULL DEFAULT false,
  cancelled_at timestamptz,
  barber_check text CHECK (barber_check IN ('attended', 'no_show')),
  barber_checked_at timestamptz,
  customer_check text CHECK (customer_check IN ('attended', 'not_attended')),
  customer_checked_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  CHECK (starts_at < ends_at),
  CHECK ((barber_check IS NULL) = (barber_checked_at IS NULL)),
  CHECK ((customer_check IS NULL) = (customer_checked_at IS NULL)),
  CHECK ((status = 'booked') = (cancelled_at IS NULL)),
  -- Dos reservas vivas del mismo barbero no se pisan, aunque lleguen al mismo tiempo.
  EXCLUDE USING gist (barber_id WITH =, tstzrange(starts_at, ends_at) WITH &&) WHERE (status = 'booked')
);
CREATE INDEX bookings_barber_idx ON bookings (barber_id, starts_at);
CREATE INDEX bookings_customer_idx ON bookings (customer_id, starts_at DESC);

CREATE TABLE reviews (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  booking_id uuid NOT NULL UNIQUE REFERENCES bookings(id),
  barber_id uuid NOT NULL REFERENCES barbers(id),
  customer_id uuid NOT NULL REFERENCES users(id),
  stars smallint NOT NULL CHECK (stars BETWEEN 1 AND 5),
  body text NOT NULL DEFAULT '' CHECK (char_length(body) <= 600),
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX reviews_barber_idx ON reviews (barber_id, created_at DESC);
