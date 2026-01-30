import Fastify from 'fastify';
import cors from 'fastify-cors';
import { PrismaClient } from '@prisma/client';
import { validate, parse } from '@tma.js/init-data-node';

const prisma = new PrismaClient();
const app = Fastify({ logger: true });

app.register(cors, { origin: process.env.CORS_ORIGIN?.split(',') ?? true, credentials: true });

function requireEnv(name) {
  const v = process.env[name];
  if (!v) throw new Error(`Missing env ${name}`);
  return v;
}

const BOT_TOKEN = requireEnv('BOT_TOKEN');

async function authHook(req, reply) {
  const initData = req.headers['x-telegram-init-data'];
  if (!initData || typeof initData !== 'string') {
    return reply.code(401).send({ error: 'Missing x-telegram-init-data' });
  }

  try {
    validate(initData, BOT_TOKEN, { expiresIn: 60 * 60 }); // 1h
    const data = parse(initData);

    if (!data.user?.id) return reply.code(401).send({ error: 'No user in initData' });

    req.tgUser = {
      tgId: String(data.user.id),
      firstName: data.user.first_name ?? null,
      lastName: data.user.last_name ?? null,
      username: data.user.username ?? null,
      photoUrl: data.user.photo_url ?? null
    };
  } catch (e) {
    req.log.warn({ err: e }, 'initData validation failed');
    return reply.code(401).send({ error: 'Invalid initData' });
  }
}

app.get('/health', async () => ({ ok: true }));

app.post('/v1/me/sync', { preHandler: authHook }, async (req) => {
  const u = req.tgUser;

  const user = await prisma.user.upsert({
    where: { tgId: u.tgId },
    update: {
      firstName: u.firstName,
      lastName: u.lastName,
      username: u.username,
      photoUrl: u.photoUrl
    },
    create: {
      tgId: u.tgId,
      firstName: u.firstName,
      lastName: u.lastName,
      username: u.username,
      photoUrl: u.photoUrl,
      profile: { create: {} }
    },
    include: { profile: true }
  });

  // Simple daily streak / points
  const now = new Date();
  const lastSeen = user.profile?.lastSeen ?? new Date(0);
  const diffDays = Math.floor((now - lastSeen) / (1000 * 60 * 60 * 24));

  let streak = user.profile?.streak ?? 0;
  let points = user.profile?.points ?? 0;

  if (diffDays >= 1 && diffDays <= 2) {
    streak += 1;
    points += 5;
  } else if (diffDays > 2) {
    streak = 1;
    points += 2;
  }

  await prisma.profile.upsert({
    where: { userId: user.id },
    update: { lastSeen: now, streak, points },
    create: { userId: user.id, lastSeen: now, streak, points }
  });

  return { user: { id: user.id, tgId: user.tgId }, profile: { streak, points } };
});

app.get('/v1/subscriptions', { preHandler: authHook }, async (req) => {
  const u = req.tgUser;
  const user = await prisma.user.findUnique({ where: { tgId: u.tgId } });
  if (!user) return { items: [] };

  const items = await prisma.subscription.findMany({
    where: { userId: user.id, isArchived: false },
    orderBy: { nextChargeAt: 'asc' }
  });

  return { items };
});

app.post('/v1/subscriptions', { preHandler: authHook }, async (req, reply) => {
  const u = req.tgUser;
  const user = await prisma.user.findUnique({ where: { tgId: u.tgId } });
  if (!user) return reply.code(400).send({ error: 'Call /v1/me/sync first' });

  const body = req.body ?? {};
  const title = String(body.title ?? '').trim();
  const amountCents = Number(body.amountCents ?? 0);
  const currency = String(body.currency ?? 'RUB').toUpperCase();
  const billingPeriod = String(body.billingPeriod ?? 'monthly');
  const periodDays = body.periodDays == null ? null : Number(body.periodDays);
  const nextChargeAt = new Date(body.nextChargeAt);
  const category = body.category == null ? null : String(body.category);
  const note = body.note == null ? null : String(body.note);

  if (!title || !Number.isFinite(amountCents) || amountCents <= 0 || isNaN(nextChargeAt.getTime())) {
    return reply.code(400).send({ error: 'Invalid payload' });
  }

  const created = await prisma.subscription.create({
    data: {
      userId: user.id,
      title,
      amountCents,
      currency,
      billingPeriod,
      periodDays,
      nextChargeAt,
      category,
      note
    }
  });

  return { item: created };
});

app.patch('/v1/subscriptions/:id', { preHandler: authHook }, async (req, reply) => {
  const u = req.tgUser;
  const user = await prisma.user.findUnique({ where: { tgId: u.tgId } });
  if (!user) return reply.code(400).send({ error: 'Call /v1/me/sync first' });

  const id = req.params.id;
  const body = req.body ?? {};

  const existing = await prisma.subscription.findFirst({ where: { id, userId: user.id } });
  if (!existing) return reply.code(404).send({ error: 'Not found' });

  const data = {};
  if (body.title != null) data.title = String(body.title).trim();
  if (body.amountCents != null) data.amountCents = Number(body.amountCents);
  if (body.currency != null) data.currency = String(body.currency).toUpperCase();
  if (body.billingPeriod != null) data.billingPeriod = String(body.billingPeriod);
  if (body.periodDays !== undefined) data.periodDays = body.periodDays == null ? null : Number(body.periodDays);
  if (body.nextChargeAt != null) data.nextChargeAt = new Date(body.nextChargeAt);
  if (body.category !== undefined) data.category = body.category == null ? null : String(body.category);
  if (body.note !== undefined) data.note = body.note == null ? null : String(body.note);
  if (body.isArchived != null) data.isArchived = Boolean(body.isArchived);

  const updated = await prisma.subscription.update({ where: { id }, data });
  return { item: updated };
});

app.get('/v1/analytics/month', { preHandler: authHook }, async (req, reply) => {
  const u = req.tgUser;
  const user = await prisma.user.findUnique({ where: { tgId: u.tgId } });
  if (!user) return reply.code(400).send({ error: 'Call /v1/me/sync first' });

  const now = new Date();
  const start = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), 1));
  const end = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() + 1, 1));

  const items = await prisma.subscription.findMany({ where: { userId: user.id, isArchived: false } });

  const totalCents = items
    .filter(s => s.nextChargeAt >= start && s.nextChargeAt < end)
    .reduce((acc, s) => acc + s.amountCents, 0);

  return { month: now.toISOString().slice(0, 7), totalCents, currencyHint: "mixed" };
});

const port = 3001;
app.listen({ port, host: '0.0.0.0' }).catch(err => {
  app.log.error(err);
  process.exit(1);
});
