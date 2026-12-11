import { MongoClient } from 'mongodb';
import { randomBytes, randomUUID, scrypt as scryptCallback, timingSafeEqual, createHash } from 'node:crypto';
import { promisify } from 'node:util';
import { existsSync } from 'node:fs';
import { loadEnvFile } from 'node:process';
import { clientAddress } from './net.mjs';
import { reviewCropPhoto } from './assistant.mjs';

if (existsSync('.env.server.local')) loadEnvFile('.env.server.local');

const scrypt = promisify(scryptCallback);
const uri = process.env.MONGODB_URI || 'mongodb://127.0.0.1:27017';
const dbName = process.env.MONGODB_DATABASE || 'smart_farmer_ai';
let database;
let connecting;
let connection;
const loginAttempts = new Map();

export async function workflowDb() {
  if (database) return database;
  connecting ||= (async () => {
    const client = new MongoClient(uri, { serverSelectionTimeoutMS: 10_000 });
    await client.connect();
    connection = client;
    const db = client.db(dbName);
    await Promise.all([
      db.collection('users').createIndex({ email: 1 }, { unique: true }),
      db.collection('users').createIndex({ id: 1 }, { unique: true }),
      db.collection('sessions').createIndex({ expiresAt: 1 }, { expireAfterSeconds: 0 }),
      db.collection('sessions').createIndex({ tokenHash: 1 }, { unique: true }),
      db.collection('sessions').createIndex({ userId: 1 }),
      db.collection('consultations').createIndex({ id: 1 }, { unique: true }),
      db.collection('consultations').createIndex({ farmer_id: 1, createdAt: -1 }),
      db.collection('consultations').createIndex({ createdAt: -1 }),
      db.collection('listings').createIndex({ id: 1 }, { unique: true }),
      db.collection('listings').createIndex({ farmer_id: 1, createdAt: -1 }),
      db.collection('listings').createIndex({ buyer_id: 1, createdAt: -1 }),
      db.collection('listings').createIndex({ createdAt: -1 }),
    ]);
    database = db;
    return db;
  })().catch((error) => { connecting = undefined; throw error; });
  return connecting;
}

export async function closeWorkflowDb() {
  await connection?.close();
  connection = undefined;
  database = undefined;
  connecting = undefined;
}

export async function hashPassword(password, salt = randomBytes(16).toString('hex')) {
  return `${salt}:${(await scrypt(password, salt, 64)).toString('hex')}`;
}

async function verifyPassword(password, stored) {
  const [salt, expected] = stored.split(':');
  const actual = await scrypt(password, salt, 64);
  return timingSafeEqual(actual, Buffer.from(expected, 'hex'));
}

const digest = (value) => createHash('sha256').update(value).digest('hex');
const cookieName = 'smart_farmer_session';
const farmTextFields = ['village', 'soil', 'crop', 'previousCrop', 'sownOn'];
const json = (res, status, value) => {
  res.writeHead(status, { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' });
  res.end(JSON.stringify(value));
};
const bad = (message, status = 400) => Object.assign(new Error(message), { status });
const bounded = (value, max) => typeof value === 'string' && value.trim().length > 0 && value.trim().length <= max;

async function body(req) {
  if (!req.headers['content-type']?.startsWith('application/json')) throw bad('Send JSON.');
  let raw = '';
  for await (const chunk of req) {
    raw += chunk;
    if (raw.length > 1_250_000) throw bad('Request is too large.', 413);
  }
  try {
    const value = JSON.parse(raw);
    if (!value || typeof value !== 'object' || Array.isArray(value)) throw bad('Invalid JSON object.');
    return value;
  } catch (error) { if (error.status) throw error; throw bad('Invalid JSON.'); }
}

async function currentUser(req, db) {
  const token = (req.headers.cookie || '').split(';').map((part) => part.trim()).find((part) => part.startsWith(`${cookieName}=`))?.slice(cookieName.length + 1);
  if (!token || !/^[a-f0-9]{64}$/.test(token)) return null;
  const session = await db.collection('sessions').findOne({ tokenHash: digest(token), expiresAt: { $gt: new Date() } });
  return session ? db.collection('users').findOne({ id: session.userId }, { projection: { passwordHash: 0 } }) : null;
}

/** The signed-in account for this request, or null. Used by other API routes (such as the AI assistant). */
export async function userFromRequest(req) {
  return currentUser(req, await workflowDb());
}

function setCookie(res, token, maxAge) {
  res.setHeader('Set-Cookie', `${cookieName}=${token}; Path=/; HttpOnly; SameSite=Strict; Max-Age=${maxAge}${process.env.NODE_ENV === 'production' ? '; Secure' : ''}`);
}

const isIsoDate = (value) => typeof value === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(value) && !Number.isNaN(Date.parse(value)) && new Date(value).toISOString().slice(0, 10) === value;

function publicUser(user) {
  return { id: user.id, email: user.email, name: user.name, role: user.role, farm: user.farm || null, ...(user.role === 'expert' ? { expertProfile: user.expertProfile || null } : {}) };
}

export async function workflowMiddleware(req, res, next) {
  const pathname = new URL(req.url, 'http://localhost').pathname;
  if (!pathname.startsWith('/api/workflow/')) return next();
  try {
    if (!['GET', 'POST'].includes(req.method)) throw bad('Method not allowed.', 405);
    if (req.method === 'POST') {
      const origin = req.headers.origin;
      const host = req.headers.host;
      if (!origin || new URL(origin).host !== host) throw bad('Invalid request origin.', 403);
    }
    const db = await workflowDb();
    const route = pathname.slice('/api/workflow/'.length);
    const user = await currentUser(req, db);
    if (req.method === 'GET' && route === 'me') return json(res, 200, { user: user ? publicUser(user) : null });
    if (req.method === 'POST' && route === 'register') {
      const data = await body(req);
      const email = String(data.email || '').trim().toLowerCase();
      if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email) || !bounded(data.name, 80) || !bounded(data.password, 128) || data.password.length < 10) throw bad('Enter a name, valid email and password of at least 10 characters.');
      const account = { id: randomUUID(), email, name: data.name.trim(), role: 'farmer', passwordHash: await hashPassword(data.password), createdAt: new Date() };
      try { await db.collection('users').insertOne(account); } catch (error) { if (error.code === 11000) throw bad('An account with this email already exists.', 409); throw error; }
      return json(res, 201, { message: 'Account created. Sign in with your new password.' });
    }
    if (req.method === 'POST' && route === 'login') {
      const data = await body(req);
      const email = String(data.email || '').trim().toLowerCase();
      const key = `${clientAddress(req)}:${email}`;
      const previous = loginAttempts.get(key);
      const attempts = previous?.until && previous.until <= Date.now() ? { count: 0, until: 0 } : previous || { count: 0, until: 0 };
      if (attempts.until > Date.now()) throw bad('Too many attempts. Try again in 15 minutes.', 429);
      const account = await db.collection('users').findOne({ email });
      const valid = account && typeof data.password === 'string' && await verifyPassword(data.password, account.passwordHash);
      if (!valid) {
        const count = attempts.count + 1;
        loginAttempts.set(key, { count, until: count >= 5 ? Date.now() + 15 * 60_000 : 0 });
        throw bad('Incorrect email or password.', 401);
      }
      loginAttempts.delete(key);
      const token = randomBytes(32).toString('hex');
      await db.collection('sessions').insertOne({ tokenHash: digest(token), userId: account.id, expiresAt: new Date(Date.now() + 7 * 86_400_000) });
      setCookie(res, token, 7 * 86_400);
      return json(res, 200, { user: publicUser(account) });
    }
    if (req.method === 'POST' && route === 'logout') {
      const token = (req.headers.cookie || '').split(';').map((part) => part.trim()).find((part) => part.startsWith(`${cookieName}=`))?.slice(cookieName.length + 1);
      if (token) await db.collection('sessions').deleteOne({ tokenHash: digest(token) });
      setCookie(res, '', 0);
      return json(res, 200, { ok: true });
    }
    if (!user) throw bad('Sign in to continue.', 401);
    if (req.method === 'POST' && route === 'password') {
      const data = await body(req);
      const account = await db.collection('users').findOne({ id: user.id });
      if (!data.currentPassword || !await verifyPassword(data.currentPassword, account.passwordHash)) throw bad('Current password is incorrect.', 401);
      if (!bounded(data.password, 128) || data.password.length < 10) throw bad('New password must be at least 10 characters.');
      await db.collection('users').updateOne({ id: user.id }, { $set: { passwordHash: await hashPassword(data.password) } });
      await db.collection('sessions').deleteMany({ userId: user.id });
      setCookie(res, '', 0);
      return json(res, 200, { message: 'Password changed. Sign in again.' });
    }
    if (req.method === 'GET' && route === 'records') {
      const consultationFilter = user.role === 'farmer' ? { farmer_id: user.id } : user.role === 'factory' ? null : {};
      const listingFilter = user.role === 'farmer' ? { farmer_id: user.id } : user.role === 'expert' ? null : {};
      // Photos are large base64 strings, so records only say whether one exists; the image comes from photo/:id.
      const [consultations, listings] = await Promise.all([
        consultationFilter ? db.collection('consultations').aggregate([
          { $match: consultationFilter }, { $sort: { createdAt: -1 } }, { $limit: 100 },
          { $addFields: { hasPhoto: { $ne: [{ $ifNull: ['$photo', null] }, null] } } },
          { $project: { _id: 0, photo: 0 } },
        ]).toArray() : [],
        listingFilter ? db.collection('listings').find(listingFilter, { projection: { _id: 0 } }).sort({ createdAt: -1 }).limit(100).toArray() : [],
      ]);
      return json(res, 200, { consultations, listings });
    }
    if (req.method === 'GET' && route.startsWith('photo/')) {
      const id = route.slice('photo/'.length);
      const filter = user.role === 'farmer' ? { id, farmer_id: user.id } : ['expert', 'admin'].includes(user.role) ? { id } : null;
      if (!filter) throw bad('Access denied.', 403);
      const item = await db.collection('consultations').findOne(filter, { projection: { _id: 0, photo: 1 } });
      const match = item?.photo && /^data:(image\/(?:jpeg|png|webp));base64,([A-Za-z0-9+/=]+)$/.exec(item.photo);
      if (!match) throw bad('Photo not found.', 404);
      const image = Buffer.from(match[2], 'base64');
      res.writeHead(200, { 'Content-Type': match[1], 'Content-Length': image.length, 'Cache-Control': 'private, max-age=3600', 'X-Content-Type-Options': 'nosniff' });
      return res.end(image);
    }
    if (req.method === 'POST' && route === 'consultations') {
      if (user.role !== 'farmer') throw bad('Farmer account required.', 403);
      const data = await body(req);
      if (!bounded(data.crop, 60) || !bounded(data.issue, 500)) throw bad('Enter a crop and a description.');
      if (data.photo && (typeof data.photo !== 'string' || data.photo.length > 1_000_000 || !/^data:image\/(jpeg|png|webp);base64,[A-Za-z0-9+/=]+$/.test(data.photo))) throw bad('Use a JPEG, PNG or WebP photo smaller than 750 KB.');
      let aiReview = null;
      if (data.photo && data.aiConsent === true) {
        try { aiReview = await reviewCropPhoto(data.crop.trim(), data.issue.trim(), data.photo); }
        catch (error) { console.error('Crop image review failed:', error instanceof Error ? error.message : 'Unknown error'); }
      }
      // The leaf model runs on the server from the 160 x 160 pixels the app prepares, so the stored result is not client-asserted.
      let modelCheck = null;
      if (data.photo && data.leafPixels != null) {
        try { modelCheck = await (await import('./disease.mjs')).modelCheckFor(data.leafPixels); }
        catch (error) { console.error('Leaf disease model failed:', error instanceof Error ? error.message : 'Unknown error'); }
      }
      let requestedExpert = null;
      if (data.expert_id != null) {
        if (!bounded(data.expert_id, 60)) throw bad('Choose an expert from the directory.');
        requestedExpert = await db.collection('users').findOne({ id: data.expert_id, role: 'expert', expertProfile: { $ne: null } }, { projection: { _id: 0, id: 1, name: 1 } });
        if (!requestedExpert) throw bad('That expert is not in the directory.');
      }
      const item = { id: randomUUID(), farmer_id: user.id, crop: data.crop.trim(), issue: data.issue.trim(), photo: data.photo || null, aiReview, modelCheck, requested_expert_id: requestedExpert?.id || null, requested_expert_name: requestedExpert?.name || null, reply: null, status: 'open', createdAt: new Date() };
      await db.collection('consultations').insertOne(item);
      return json(res, 201, { id: item.id, aiReview, modelCheck });
    }
    if (req.method === 'POST' && route === 'reply') {
      if (user.role !== 'expert') throw bad('Expert account required.', 403);
      const data = await body(req);
      if (!bounded(data.id, 60) || !bounded(data.reply, 1000)) throw bad('Enter a reply.');
      const request = await db.collection('consultations').findOne({ id: data.id, status: 'open' });
      if (!request) throw bad('This request is no longer open.', 409);
      if (request.aiReview && !['supported', 'incorrect', 'insufficient'].includes(data.aiVerdict)) throw bad('Review the AI observations before replying.');
      if (!request.aiReview && data.aiVerdict != null) throw bad('This request has no AI observations.');
      const result = await db.collection('consultations').updateOne({ id: data.id, status: 'open' }, { $set: { reply: data.reply.trim(), aiVerdict: data.aiVerdict || null, reviewedAt: new Date(), status: 'answered', expert_id: user.id } });
      if (!result.matchedCount) throw bad('This request is no longer open.', 409);
      return json(res, 200, { ok: true });
    }
    if (req.method === 'POST' && route === 'listings') {
      if (user.role !== 'farmer') throw bad('Farmer account required.', 403);
      const data = await body(req);
      if (!bounded(data.crop, 60) || !Number.isFinite(data.quantity) || data.quantity <= 0 || data.quantity > 1_000_000 || !Number.isFinite(data.price) || data.price <= 0 || data.price > 1_000_000) throw bad('Enter a crop, quantity and price.');
      const today = new Date().toISOString().slice(0, 10);
      const yearAhead = new Date(Date.now() + 366 * 86_400_000).toISOString().slice(0, 10);
      if (data.availableFrom != null && data.availableFrom !== '' && !(isIsoDate(data.availableFrom) && data.availableFrom >= today && data.availableFrom <= yearAhead)) throw bad('Choose a harvest date from today up to one year ahead.');
      // Upcoming harvests let factories plan; the location comes from the farmer's own saved farm record.
      const item = { id: randomUUID(), farmer_id: user.id, crop: data.crop.trim(), quantity: data.quantity, price: data.price, availableFrom: data.availableFrom || null, location: user.farm?.village || null, buyer_id: null, status: 'available', createdAt: new Date() };
      await db.collection('listings').insertOne(item);
      return json(res, 201, { id: item.id });
    }
    if (req.method === 'GET' && route === 'experts') {
      const experts = await db.collection('users').find({ role: 'expert', expertProfile: { $ne: null } }, { projection: { _id: 0, id: 1, name: 1, expertProfile: 1 } }).sort({ name: 1 }).limit(200).toArray();
      return json(res, 200, { experts });
    }
    if (req.method === 'POST' && route === 'expert-profile') {
      if (user.role !== 'expert') throw bad('Expert account required.', 403);
      const data = await body(req);
      const limits = { specialization: 100, district: 80, languages: 80, crops: 200, bio: 500 };
      const profile = {};
      for (const [key, max] of Object.entries(limits)) {
        const value = data[key] == null ? '' : data[key];
        if (typeof value !== 'string' || value.length > max) throw bad('Check your directory profile.');
        profile[key] = value.trim();
      }
      if (!profile.specialization || !profile.district) throw bad('Enter your specialization and district.');
      await db.collection('users').updateOne({ id: user.id }, { $set: { expertProfile: { ...profile, updatedAt: new Date() } } });
      return json(res, 200, { ok: true });
    }
    if (req.method === 'POST' && route === 'order') {
      if (user.role !== 'factory') throw bad('Factory account required.', 403);
      const data = await body(req);
      if (!bounded(data.id, 60)) throw bad('Invalid offer.');
      const filter = data.action === 'complete' ? { id: data.id, status: 'ordered', buyer_id: user.id } : data.action === 'place' ? { id: data.id, status: 'available' } : null;
      if (!filter) throw bad('Invalid order action.');
      const update = data.action === 'place' ? { status: 'ordered', buyer_id: user.id } : { status: 'completed' };
      const result = await db.collection('listings').updateOne(filter, { $set: update });
      if (!result.matchedCount) throw bad('This offer changed or belongs to another factory.', 409);
      return json(res, 200, { ok: true });
    }
    if (req.method === 'GET' && route.startsWith('listing/')) {
      const id = route.slice('listing/'.length);
      const filter = user.role === 'farmer' ? { id, farmer_id: user.id } : user.role === 'factory' ? { id, buyer_id: user.id } : user.role === 'admin' ? { id } : null;
      if (!filter) throw bad('Access denied.', 403);
      const listing = await db.collection('listings').findOne(filter, { projection: { _id: 0 } });
      if (!listing) throw bad('Offer not found.', 404);
      return json(res, 200, { listing });
    }
    if (req.method === 'POST' && route === 'farm') {
      if (user.role !== 'farmer') throw bad('Farmer account required.', 403);
      const data = await body(req);
      const farm = data.farm;
      if (!farm || typeof farm !== 'object' || !Number.isFinite(farm.area) || farm.area <= 0 || farm.area > 100_000 || !farmTextFields.every((key) => typeof farm[key] === 'string' && farm[key].length <= 100) ||
          (farm.irrigation != null && (typeof farm.irrigation !== 'string' || farm.irrigation.length > 100)) ||
          (farm.soilPh != null && (!Number.isFinite(farm.soilPh) || farm.soilPh < 0 || farm.soilPh > 14)) ||
          ['soilN', 'soilP', 'soilK'].some((key) => farm[key] != null && (!Number.isFinite(farm[key]) || farm[key] < 0 || farm[key] > 2000)) ||
          (farm.soilTestDate && (typeof farm.soilTestDate !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(farm.soilTestDate) || Number.isNaN(Date.parse(farm.soilTestDate)) || new Date(farm.soilTestDate).toISOString().slice(0, 10) !== farm.soilTestDate || farm.soilTestDate > new Date().toISOString().slice(0, 10)))) throw bad('Check your farm details.');
      // Store only known fields so a client cannot add arbitrary keys to the account record.
      const saved = { area: farm.area };
      for (const key of farmTextFields) saved[key] = farm[key];
      if (farm.irrigation != null) saved.irrigation = farm.irrigation;
      if (farm.soilPh != null) saved.soilPh = farm.soilPh;
      for (const key of ['soilN', 'soilP', 'soilK']) if (farm[key] != null) saved[key] = farm[key];
      if (farm.soilTestDate) saved.soilTestDate = farm.soilTestDate;
      await db.collection('users').updateOne({ id: user.id }, { $set: { farm: saved } });
      return json(res, 200, { ok: true });
    }
    throw bad('Not found.', 404);
  } catch (error) {
    const status = error.status || 503;
    // Log why the database failed (never the connection string) so hosting logs show the cause.
    if (!error.status) console.error('MongoDB error:', error?.name || 'Error', '-', String(error?.message || error).replace(/mongodb(\+srv)?:\/\/[^\s@]*@/g, 'mongodb$1://***@'));
    json(res, status, { error: error.status ? error.message : 'MongoDB is unavailable. Check that the MongoDB service is running.' });
  }
}
