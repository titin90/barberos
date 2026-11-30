// Datos de prueba para desarrollo. Destructivo: borra todo. Solo corre contra una base local.
import 'dotenv/config';
import { chromium } from 'playwright-core';
import postgres from 'postgres';
import { addDays, localDate, zonedToUtc } from '../lib/domain/time';

const url = process.env.DATABASE_URL ?? '';
if (!/@(127\.0\.0\.1|localhost)[:/]/.test(url)) throw new Error('El seed solo corre contra una base local');
const sql = postgres(url, { max: 1, onnotice: () => {} });

const PALETTES = [['#2b2b2b', '#8c6d4f'], ['#1f2a33', '#a3a3a3'], ['#3a2c24', '#d8c3a5'], ['#232323', '#6b7f73'], ['#2e2a28', '#b08b6e'], ['#1c1c1c', '#c9b79c']];

/** Imágenes de relleno: siluetas abstractas, para no usar fotos de nadie. */
async function placeholderPhotos(n: number): Promise<Buffer[]> {
  const browser = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH ?? '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome' });
  const page = await browser.newPage({ viewport: { width: 600, height: 600 } });
  const out: Buffer[] = [];
  for (let i = 0; i < n; i++) {
    const [bg, fg] = PALETTES[i % PALETTES.length]!;
    const fade = 30 + (i * 17) % 40;
    await page.setContent(`<body style="margin:0"><svg width="600" height="600" xmlns="http://www.w3.org/2000/svg">
      <defs><linearGradient id="f" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${fg}"/><stop offset="${fade}%" stop-color="${fg}"/><stop offset="100%" stop-color="${bg}"/></linearGradient></defs>
      <rect width="600" height="600" fill="${bg}"/>
      <ellipse cx="300" cy="300" rx="150" ry="185" fill="url(#f)" transform="rotate(${(i % 3) * 8 - 8} 300 300)"/>
      <rect x="220" y="470" width="160" height="140" fill="${fg}" opacity="0.7"/>
      <text x="24" y="572" font-family="system-ui" font-size="20" fill="#ffffff" opacity="0.55">foto de ejemplo ${i + 1}</text>
    </svg></body>`);
    out.push(await page.screenshot({ type: 'jpeg', quality: 80 }));
  }
  await browser.close();
  return out;
}

const BARBERS = [
  { name: 'Nico Fades', slug: 'nico-fades', commune: 'Ñuñoa', address: 'Irarrázaval 2401, local 3', ig: 'nicofades', bio: 'Degradados y diseños. 8 años cortando en Ñuñoa.', photos: 14, certified: true },
  { name: 'Barbería Don Lalo', slug: 'don-lalo', commune: 'Providencia', address: 'Manuel Montt 1150', ig: 'donlalobarber', bio: 'Corte clásico, navaja y toalla caliente.', photos: 12, certified: true },
  { name: 'Seba Cuts', slug: 'seba-cuts', commune: 'Maipú', address: '', ig: 'sebacuts', bio: 'Atiendo en mi casa en Maipú. Cortes urbanos, mullet y crop.', photos: 6, certified: false },
  { name: 'La Navaja', slug: 'la-navaja', commune: 'Santiago', address: 'Merced 345', ig: '', bio: 'Barba y perfilado.', photos: 4, certified: false },
];
const CUSTOMERS = ['Matías Rojas', 'Benjamín Soto', 'Vicente Muñoz', 'Martín Díaz', 'Joaquín Pérez', 'Tomás Silva', 'Agustín Morales', 'Lucas Fuentes', 'Diego Araya', 'Felipe Castro'];
const COMMENTS = ['Impecable el degradado, muy puntual.', 'Buena conversa y el corte quedó tal cual lo pedí.', 'Volvería, aunque me hizo esperar 10 minutos.', 'El mejor perfilado de barba que me han hecho.', '', 'Muy prolijo con la nuca.', 'Precio justo y buen trato.'];

await sql.begin(async (tx) => {
  await tx`TRUNCATE notifications_sent, push_subscriptions, login_requests, reviews, bookings, certification_applications, portfolio_items, time_off, availability_rules, services, barbers, users CASCADE`;
});

const [admin] = await sql<{ id: string }[]>`INSERT INTO users (phone_e164, name) VALUES ('+56911111111', 'Socio Revisor') RETURNING id`;
const customers: string[] = [];
for (const [i, name] of CUSTOMERS.entries()) {
  const [c] = await sql<{ id: string }[]>`INSERT INTO users (phone_e164, name) VALUES (${`+5698${String(1000000 + i).padStart(7, '0')}`}, ${name}) RETURNING id`;
  customers.push(c!.id);
}

const photos = await placeholderPhotos(14);
const today = localDate(new Date());
let phone = 0;

for (const b of BARBERS) {
  const [u] = await sql<{ id: string }[]>`INSERT INTO users (phone_e164, name) VALUES (${`+5697${String(2000000 + phone++).padStart(7, '0')}`}, ${b.name}) RETURNING id`;
  const [barber] = await sql<{ id: string }[]>`
    INSERT INTO barbers (user_id, slug, display_name, bio, commune, address, instagram, published)
    VALUES (${u!.id}, ${b.slug}, ${b.name}, ${b.bio}, ${b.commune}, ${b.address}, ${b.ig}, true) RETURNING id`;
  const bid = barber!.id;

  const svc = await sql<{ id: string; name: string; duration_min: number }[]>`
    INSERT INTO services (barber_id, name, duration_min, price_clp) VALUES
      (${bid}, 'Corte', 40, 12000), (${bid}, 'Corte + barba', 60, 16000), (${bid}, 'Perfilado de barba', 30, 7000)
    RETURNING id, name, duration_min`;
  for (const wd of [1, 2, 3, 4, 5, 6]) {
    await sql`INSERT INTO availability_rules (barber_id, weekday, start_min, end_min) VALUES (${bid}, ${wd}, 600, 840), (${bid}, ${wd}, 900, ${wd === 6 ? 1080 : 1200})`;
  }
  for (let i = 0; i < b.photos; i++) {
    await sql`INSERT INTO portfolio_items (barber_id, mime, bytes, created_at) VALUES (${bid}, 'image/jpeg', ${photos[i]!}, now() - ${`${i} hours`}::interval)`;
  }
  if (b.certified) {
    await sql`INSERT INTO certification_applications (barber_id, status, scores, reviewed_by, reviewed_at)
      VALUES (${bid}, 'certified', ${sql.json({ technique: 3, variety: 2, finish: 3, presentation: 2 })}, ${admin!.id}, now() - interval '20 days')`;
  }

  // Historial: citas pasadas confirmadas por ambos, con reseña.
  const history = b.certified ? 8 : 3;
  for (let i = 0; i < history; i++) {
    const day = addDays(today, -(i * 3 + 2));
    const s = svc[i % 2]!;
    const start = zonedToUtc(day, 600 + (i % 4) * 60);
    const end = new Date(start.getTime() + s.duration_min * 60_000);
    const cust = customers[(i + phone) % customers.length]!;
    const [bk] = await sql<{ id: string }[]>`
      INSERT INTO bookings (barber_id, customer_id, service_id, service_name, starts_at, ends_at, barber_check, barber_checked_at, customer_check, customer_checked_at, created_at)
      VALUES (${bid}, ${cust}, ${s.id}, ${s.name}, ${start}, ${end}, 'attended', ${end}, 'attended', ${end}, ${new Date(start.getTime() - 3 * 86_400_000)})
      RETURNING id`;
    const stars = b.slug === 'la-navaja' ? 3 + (i % 2) : i % 5 === 3 ? 4 : 5;
    await sql`INSERT INTO reviews (booking_id, barber_id, customer_id, stars, body, created_at) VALUES (${bk!.id}, ${bid}, ${cust}, ${stars}, ${COMMENTS[i % COMMENTS.length]!}, ${new Date(end.getTime() + 3_600_000)})`;
  }

  // Próximas horas para que la agenda no esté vacía.
  // Una hora futura por cliente, como exige la app: clientes 1 a 8, dos por barbero.
  for (let i = 0; i < 2; i++) {
    const day = addDays(today, i + 1);
    const start = zonedToUtc(day, 660 + i * 60);
    const s = svc[0]!;
    await sql`INSERT INTO bookings (barber_id, customer_id, service_id, service_name, starts_at, ends_at)
      VALUES (${bid}, ${customers[1 + (phone - 1) * 2 + i]!}, ${s.id}, ${s.name}, ${start}, ${new Date(start.getTime() + s.duration_min * 60_000)})`;
  }

  if (b.slug === 'nico-fades') {
    // Una cita de ayer sin marcar por el barbero y una en disputa.
    const y = zonedToUtc(addDays(today, -1), 1020);
    await sql`INSERT INTO bookings (barber_id, customer_id, service_id, service_name, starts_at, ends_at, customer_check, customer_checked_at)
      VALUES (${bid}, ${customers[0]!}, ${svc[0]!.id}, ${svc[0]!.name}, ${y}, ${new Date(y.getTime() + 45 * 60_000)}, 'attended', ${new Date(y.getTime() + 50 * 60_000)})`;
    const d = zonedToUtc(addDays(today, -4), 1080);
    await sql`INSERT INTO bookings (barber_id, customer_id, service_id, service_name, starts_at, ends_at, barber_check, barber_checked_at, customer_check, customer_checked_at)
      VALUES (${bid}, ${customers[5]!}, ${svc[0]!.id}, ${svc[0]!.name}, ${d}, ${new Date(d.getTime() + 45 * 60_000)}, 'no_show', ${new Date(d.getTime() + 3_600_000)}, 'attended', ${new Date(d.getTime() + 7_200_000)})`;
  }
}

// Una postulación pendiente para probar la revisión.
const [seba] = await sql<{ id: string }[]>`SELECT id FROM barbers WHERE slug = 'seba-cuts'`;
await sql`INSERT INTO certification_applications (barber_id) VALUES (${seba!.id})`;

// Al primer cliente, una cita pasada confirmada por ambos y sin reseña, para probar el flujo.
const [nico] = await sql<{ id: string }[]>`SELECT id FROM barbers WHERE slug = 'nico-fades'`;
const p = zonedToUtc(addDays(today, -2), 1140);
await sql`INSERT INTO bookings (barber_id, customer_id, service_name, starts_at, ends_at, barber_check, barber_checked_at, customer_check, customer_checked_at)
  VALUES (${nico!.id}, ${customers[0]!}, 'Corte + barba', ${p}, ${new Date(p.getTime() + 3_600_000)}, 'attended', ${new Date(p.getTime() + 3_700_000)}, 'attended', ${new Date(p.getTime() + 3_800_000)})`;

await sql.end();
console.log(`Listo. Admin: +56 9 1111 1111. Cliente de prueba: +56 9 8100 0000 (Matías). Barbero: +56 9 7200 0000 (Nico Fades).`);
