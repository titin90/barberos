import postgres from 'postgres';
import { afterAll, beforeEach, describe, expect, it } from 'vitest';

const url = process.env.DATABASE_URL ?? '';
if (!/barberos_test/.test(url)) throw new Error('Los tests de integración corren solo contra barberos_test');
const sql = postgres(url, { max: 2, onnotice: () => {} });

let barberId: string;
let customer: string;
let other: string;
const at = (h: number, m = 0) => new Date(Date.UTC(2027, 0, 10, h, m));

async function book(customerId: string, start: Date, end: Date) {
  const [r] = await sql<{ id: string }[]>`
    INSERT INTO bookings (barber_id, customer_id, service_name, starts_at, ends_at)
    VALUES (${barberId}, ${customerId}, 'Corte', ${start}, ${end}) RETURNING id`;
  return r!.id;
}

beforeEach(async () => {
  await sql`TRUNCATE notifications_sent, push_subscriptions, login_requests, reviews, bookings, certification_applications, portfolio_items, time_off, availability_rules, services, barbers, users CASCADE`;
  const [u, c, o] = await sql<{ id: string }[]>`
    INSERT INTO users (phone_e164, name) VALUES ('+56970000000', 'Barbero'), ('+56980000000', 'Cliente'), ('+56980000001', 'Otro')
    RETURNING id`;
  customer = c!.id;
  other = o!.id;
  const [b] = await sql<{ id: string }[]>`INSERT INTO barbers (user_id, slug, display_name, commune) VALUES (${u!.id}, 'barbero-test', 'Barbero', 'Ñuñoa') RETURNING id`;
  barberId = b!.id;
});

afterAll(() => sql.end());

describe('reservas', () => {
  it('dos reservas vivas del mismo barbero no se pisan', async () => {
    await book(customer, at(14), at(14, 45));
    await expect(book(other, at(14, 30), at(15, 15))).rejects.toMatchObject({ code: '23P01' });
  });

  it('pegadas sí se puede', async () => {
    await book(customer, at(14), at(14, 45));
    await expect(book(other, at(14, 45), at(15, 30))).resolves.toBeTypeOf('string');
  });

  it('cancelar libera la hora', async () => {
    const id = await book(customer, at(14), at(14, 45));
    await sql`UPDATE bookings SET status = 'cancelled_by_customer', cancelled_at = now() WHERE id = ${id}`;
    await expect(book(other, at(14), at(14, 45))).resolves.toBeTypeOf('string');
  });

  it('dos inserciones simultáneas: solo una gana', async () => {
    const results = await Promise.allSettled([book(customer, at(16), at(16, 45)), book(other, at(16), at(16, 45))]);
    expect(results.filter((r) => r.status === 'fulfilled')).toHaveLength(1);
  });

  it('marca y fecha de marca van juntas', async () => {
    const id = await book(customer, at(14), at(14, 45));
    await expect(sql`UPDATE bookings SET barber_check = 'attended' WHERE id = ${id}`).rejects.toMatchObject({ code: '23514' });
  });
});

describe('reseñas', () => {
  it('una sola por reserva', async () => {
    const id = await book(customer, at(10), at(10, 45));
    await sql`INSERT INTO reviews (booking_id, barber_id, customer_id, stars) VALUES (${id}, ${barberId}, ${customer}, 5)`;
    await expect(sql`INSERT INTO reviews (booking_id, barber_id, customer_id, stars) VALUES (${id}, ${barberId}, ${customer}, 4)`).rejects.toMatchObject({ code: '23505' });
  });

  it('estrellas entre 1 y 5', async () => {
    const id = await book(customer, at(10), at(10, 45));
    await expect(sql`INSERT INTO reviews (booking_id, barber_id, customer_id, stars) VALUES (${id}, ${barberId}, ${customer}, 6)`).rejects.toMatchObject({ code: '23514' });
  });
});

describe('datos', () => {
  it('solo celulares chilenos', async () => {
    await expect(sql`INSERT INTO users (phone_e164) VALUES ('+5622123456')`).rejects.toMatchObject({ code: '23514' });
  });

  it('el precio de un servicio es obligatorio', async () => {
    await expect(sql`INSERT INTO services (barber_id, name, duration_min) VALUES (${barberId}, 'Corte', 40)`).rejects.toMatchObject({ code: '23502' });
  });

  it('bloques solo con pasos permitidos', async () => {
    await expect(sql`UPDATE barbers SET slot_step_min = 7 WHERE id = ${barberId}`).rejects.toMatchObject({ code: '23514' });
  });

  it('una solicitud de login verificada lleva teléfono', async () => {
    await expect(sql`INSERT INTO login_requests (secret_hash, token, verified_at, expires_at) VALUES ('x', 'ABC234', now(), now())`).rejects.toMatchObject({ code: '23514' });
  });

  it('un aviso por reserva y tipo', async () => {
    const id = await book(customer, at(9), at(9, 40));
    await sql`INSERT INTO notifications_sent (booking_id, kind) VALUES (${id}, 'reminder')`;
    await expect(sql`INSERT INTO notifications_sent (booking_id, kind) VALUES (${id}, 'reminder')`).rejects.toMatchObject({ code: '23505' });
  });

  it('una sola postulación pendiente por barbero', async () => {
    await sql`INSERT INTO certification_applications (barber_id) VALUES (${barberId})`;
    await expect(sql`INSERT INTO certification_applications (barber_id) VALUES (${barberId})`).rejects.toMatchObject({ code: '23505' });
  });
});
