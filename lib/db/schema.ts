// Espejo tipado de drizzle/migrations. Las migraciones SQL son la fuente de verdad.
import { boolean, customType, integer, jsonb, pgTable, smallint, text, timestamp, uuid } from 'drizzle-orm/pg-core';

const bytea = customType<{ data: Buffer; driverData: Buffer }>({ dataType: () => 'bytea' });
const ts = (name: string) => timestamp(name, { withTimezone: true, mode: 'date' });

export const users = pgTable('users', {
  id: uuid('id').primaryKey().defaultRandom(),
  phoneE164: text('phone_e164').notNull(),
  name: text('name'),
  createdAt: ts('created_at').notNull().defaultNow(),
});

export const loginRequests = pgTable('login_requests', {
  id: uuid('id').primaryKey().defaultRandom(),
  secretHash: text('secret_hash').notNull(),
  token: text('token').notNull(),
  phoneE164: text('phone_e164'),
  verifiedAt: ts('verified_at'),
  consumedAt: ts('consumed_at'),
  expiresAt: ts('expires_at').notNull(),
  createdAt: ts('created_at').notNull().defaultNow(),
});

export const pushSubscriptions = pgTable('push_subscriptions', {
  id: uuid('id').primaryKey().defaultRandom(),
  userId: uuid('user_id').notNull(),
  endpoint: text('endpoint').notNull(),
  p256dh: text('p256dh').notNull(),
  auth: text('auth').notNull(),
  createdAt: ts('created_at').notNull().defaultNow(),
});

export const notificationsSent = pgTable('notifications_sent', {
  bookingId: uuid('booking_id').notNull(),
  kind: text('kind', { enum: ['reminder', 'ask_customer', 'ask_barber'] }).notNull(),
  sentAt: ts('sent_at').notNull().defaultNow(),
});

export const barbers = pgTable('barbers', {
  id: uuid('id').primaryKey().defaultRandom(),
  userId: uuid('user_id').notNull(),
  slug: text('slug').notNull(),
  displayName: text('display_name').notNull(),
  bio: text('bio').notNull().default(''),
  commune: text('commune').notNull(),
  address: text('address').notNull().default(''),
  instagram: text('instagram').notNull().default(''),
  published: boolean('published').notNull().default(false),
  slotStepMin: smallint('slot_step_min').notNull().default(20),
  bufferMin: smallint('buffer_min').notNull().default(0),
  createdAt: ts('created_at').notNull().defaultNow(),
});

export const services = pgTable('services', {
  id: uuid('id').primaryKey().defaultRandom(),
  barberId: uuid('barber_id').notNull(),
  name: text('name').notNull(),
  durationMin: integer('duration_min').notNull(),
  priceClp: integer('price_clp').notNull(),
  active: boolean('active').notNull().default(true),
  createdAt: ts('created_at').notNull().defaultNow(),
});

export const availabilityRules = pgTable('availability_rules', {
  id: uuid('id').primaryKey().defaultRandom(),
  barberId: uuid('barber_id').notNull(),
  weekday: smallint('weekday').notNull(),
  startMin: smallint('start_min').notNull(),
  endMin: smallint('end_min').notNull(),
});

export const timeOff = pgTable('time_off', {
  id: uuid('id').primaryKey().defaultRandom(),
  barberId: uuid('barber_id').notNull(),
  startsAt: ts('starts_at').notNull(),
  endsAt: ts('ends_at').notNull(),
  note: text('note').notNull().default(''),
});

export const portfolioItems = pgTable('portfolio_items', {
  id: uuid('id').primaryKey().defaultRandom(),
  barberId: uuid('barber_id').notNull(),
  mime: text('mime').notNull(),
  bytes: bytea('bytes').notNull(),
  caption: text('caption').notNull().default(''),
  createdAt: ts('created_at').notNull().defaultNow(),
});

export const certificationApplications = pgTable('certification_applications', {
  id: uuid('id').primaryKey().defaultRandom(),
  barberId: uuid('barber_id').notNull(),
  status: text('status', { enum: ['pending', 'certified', 'rejected'] }).notNull().default('pending'),
  scores: jsonb('scores').$type<Record<string, number>>(),
  notes: text('notes').notNull().default(''),
  reviewedBy: uuid('reviewed_by'),
  reviewedAt: ts('reviewed_at'),
  createdAt: ts('created_at').notNull().defaultNow(),
});

export const bookings = pgTable('bookings', {
  id: uuid('id').primaryKey().defaultRandom(),
  barberId: uuid('barber_id').notNull(),
  customerId: uuid('customer_id').notNull(),
  serviceId: uuid('service_id'),
  serviceName: text('service_name').notNull(),
  startsAt: ts('starts_at').notNull(),
  endsAt: ts('ends_at').notNull(),
  status: text('status', { enum: ['booked', 'cancelled_by_customer', 'cancelled_by_barber'] }).notNull().default('booked'),
  cancelledLate: boolean('cancelled_late').notNull().default(false),
  cancelledAt: ts('cancelled_at'),
  barberCheck: text('barber_check', { enum: ['attended', 'no_show'] }),
  barberCheckedAt: ts('barber_checked_at'),
  customerCheck: text('customer_check', { enum: ['attended', 'not_attended'] }),
  customerCheckedAt: ts('customer_checked_at'),
  createdAt: ts('created_at').notNull().defaultNow(),
});

export const reviews = pgTable('reviews', {
  id: uuid('id').primaryKey().defaultRandom(),
  bookingId: uuid('booking_id').notNull(),
  barberId: uuid('barber_id').notNull(),
  customerId: uuid('customer_id').notNull(),
  stars: smallint('stars').notNull(),
  body: text('body').notNull().default(''),
  createdAt: ts('created_at').notNull().defaultNow(),
});
