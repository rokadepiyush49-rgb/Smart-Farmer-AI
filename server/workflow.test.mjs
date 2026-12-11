import test from 'node:test';
import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import { randomUUID } from 'node:crypto';

test('MongoDB roles complete consultation and harvest workflows', async () => {
  process.env.MONGODB_DATABASE = `smart_farmer_test_${randomUUID().replaceAll('-', '')}`;
  const { workflowDb, closeWorkflowDb, hashPassword } = await import('./workflow.mjs');
  const { apiMiddleware } = await import('./app.mjs');
  const db = await workflowDb();
  const password = 'test-password-123';
  const accounts = {};
  for (const role of ['farmer', 'expert', 'factory', 'admin']) {
    accounts[role] = { id: randomUUID(), email: `${role}@example.test`, name: role, role, passwordHash: await hashPassword(password) };
    await db.collection('users').insertOne(accounts[role]);
  }
  const server = createServer((req, res) => apiMiddleware(req, res, () => { res.statusCode = 404; res.end(); }));
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  const base = `http://127.0.0.1:${server.address().port}`;
  const cookies = {};
  async function call(role, path, data) {
    const response = await fetch(`${base}/api/workflow/${path}`, {
      method: data === undefined ? 'GET' : 'POST',
      headers: { ...(data === undefined ? {} : { 'content-type': 'application/json', origin: base }), ...(cookies[role] ? { cookie: cookies[role] } : {}) },
      body: data === undefined ? undefined : JSON.stringify(data),
    });
    if (response.headers.get('set-cookie')) cookies[role] = response.headers.get('set-cookie').split(';')[0];
    const type = response.headers.get('content-type') || '';
    return { status: response.status, type, data: type.startsWith('application/json') ? await response.json() : Buffer.from(await response.arrayBuffer()) };
  }
  try {
    assert.equal((await call('farmer', 'records')).status, 401);
    assert.equal((await call('farmer', 'register', { email: 'new@example.test', name: 'New farmer', password, role: 'admin' })).status, 201);
    assert.equal((await db.collection('users').findOne({ email: 'new@example.test' })).role, 'farmer');
    assert.equal((await call('farmer', 'login', { email: accounts.farmer.email, password })).status, 200);
    assert.equal((await call('expert', 'login', { email: accounts.expert.email, password })).status, 200);
    assert.equal((await call('factory', 'login', { email: accounts.factory.email, password })).status, 200);
    assert.equal((await call('admin', 'login', { email: accounts.admin.email, password })).status, 200);
    assert.equal((await call('expert', 'listings', { crop: 'Wheat', quantity: 2, price: 2000 })).status, 403);
    assert.equal((await call('factory', 'consultations', { crop: 'Wheat', issue: 'test' })).status, 403);
    const consultation = await call('farmer', 'consultations', { crop: 'Wheat', issue: 'Yellow leaves' });
    assert.equal(consultation.status, 201);
    const photo = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+/e9kAAAAASUVORK5CYII=';
    const photoRequest = await call('farmer', 'consultations', { crop: 'Wheat', issue: 'Visible spots', photo });
    assert.equal(photoRequest.status, 201);
    assert.equal(photoRequest.data.aiReview, null);
    const expertView = (await call('expert', 'records')).data.consultations[0];
    assert.equal(expertView.photo, undefined, 'records must not carry photo data');
    assert.equal(expertView.hasPhoto, true);
    const image = await call('expert', `photo/${photoRequest.data.id}`);
    assert.equal(image.status, 200);
    assert.equal(image.type, 'image/png');
    assert.equal(image.data.toString('base64'), photo.split(',')[1]);
    assert.equal((await call('factory', `photo/${photoRequest.data.id}`)).status, 403);
    assert.equal((await call('farmer', `photo/${consultation.data.id}`)).status, 404);
    assert.equal((await call('expert', 'records')).data.consultations.length, 2);
    assert.equal((await call('factory', 'records')).data.consultations.length, 0);
    await db.collection('consultations').updateOne({ id: photoRequest.data.id }, { $set: { aiReview: 'Spots are visible.' } });
    assert.equal((await call('expert', 'reply', { id: photoRequest.data.id, reply: 'Please send a clearer photo.' })).status, 400);
    assert.equal((await call('expert', 'reply', { id: photoRequest.data.id, reply: 'The image is insufficient for a diagnosis.', aiVerdict: 'insufficient' })).status, 200);
    assert.equal((await call('farmer', 'records')).data.consultations.find((item) => item.id === photoRequest.data.id).aiVerdict, 'insufficient');
    assert.equal((await call('expert', 'reply', { id: consultation.data.id, reply: 'Ask a local agronomist to inspect the leaves.' })).status, 200);
    assert.equal((await call('farmer', 'records')).data.consultations.find((item) => item.id === consultation.data.id).status, 'answered');
    const listing = await call('farmer', 'listings', { crop: 'Wheat', quantity: 2, price: 2000 });
    assert.equal(listing.status, 201);
    assert.equal((await call('expert', 'records')).data.listings.length, 0);
    assert.equal((await call('factory', 'order', { id: listing.data.id, action: 'place' })).status, 200);
    assert.equal((await call('factory', 'order', { id: listing.data.id, action: 'place' })).status, 409);
    assert.equal((await call('factory', 'order', { id: listing.data.id, action: 'complete' })).status, 200);
    assert.equal((await call('farmer', `listing/${listing.data.id}`)).data.listing.status, 'completed');
    assert.equal((await call('admin', 'records')).data.listings.length, 1);
    assert.equal((await call('farmer', 'farm', { farm: { village: 'Wardha', area: 2, soil: 'Black', crop: 'Wheat', previousCrop: 'Rice', sownOn: '2026-12-01', irrigation: 'Well', soilPh: 7.1, soilN: 280, soilP: 22, soilK: 310, soilTestDate: '2026-12-01', role: 'admin', extra: 'x'.repeat(5000) } })).status, 200);
    const savedFarm = (await call('farmer', 'me')).data.user.farm;
    assert.equal(savedFarm.extra, undefined, 'unknown farm keys are dropped');
    assert.equal(savedFarm.role, undefined);
    assert.equal(savedFarm.soilN, 280);
    assert.equal((await call('farmer', 'farm', { farm: { village: 'Wardha', area: 2, soil: 'Black', crop: 'Wheat', previousCrop: 'Rice', sownOn: '2026-12-01', soilK: -1 } })).status, 400);
    assert.equal((await call('farmer', 'me')).data.user.farm.village, 'Wardha');
    assert.equal((await call('farmer', 'me')).data.user.farm.soilPh, 7.1);
    assert.equal((await call('farmer', 'farm', { farm: { village: 'Wardha', area: 2, soil: 'Black', crop: 'Wheat', previousCrop: 'Rice', sownOn: '2026-12-01', soilPh: 15 } })).status, 400);
    assert.equal((await call('farmer', 'expert-profile', { specialization: 'x', district: 'y' })).status, 403);
    assert.equal((await call('expert', 'expert-profile', { specialization: '', district: 'Wardha' })).status, 400);
    assert.equal((await call('expert', 'expert-profile', { specialization: 'Plant pathology', district: 'Wardha, Maharashtra', languages: 'Marathi', crops: 'Cotton', bio: 'KVK scientist' })).status, 200);
    const directory = (await call('farmer', 'experts')).data.experts;
    assert.equal(directory.length, 1);
    assert.equal(directory[0].email, undefined, 'directory does not expose email');
    assert.equal(directory[0].expertProfile.specialization, 'Plant pathology');
    const addressed = await call('farmer', 'consultations', { crop: 'Cotton', issue: 'Curling leaves', expert_id: accounts.expert.id });
    assert.equal(addressed.status, 201);
    assert.equal((await call('expert', 'records')).data.consultations.find((item) => item.id === addressed.data.id).requested_expert_name, 'expert');
    assert.equal((await call('farmer', 'consultations', { crop: 'Cotton', issue: 'x', expert_id: accounts.factory.id })).status, 400);
    const upcomingDate = new Date(Date.now() + 30 * 86_400_000).toISOString().slice(0, 10);
    const upcoming = await call('farmer', 'listings', { crop: 'Cotton', quantity: 10, price: 7000, availableFrom: upcomingDate });
    assert.equal(upcoming.status, 201);
    const factoryListing = (await call('factory', 'records')).data.listings.find((item) => item.id === upcoming.data.id);
    assert.equal(factoryListing.availableFrom, upcomingDate);
    assert.equal(factoryListing.location, 'Wardha', 'offer carries the farmer\'s saved village');
    assert.equal((await call('farmer', 'listings', { crop: 'Cotton', quantity: 1, price: 1, availableFrom: '2020-01-01' })).status, 400);
    const { loadMeta } = await import('./disease.mjs');
    const leafRequest = await call('farmer', 'consultations', { crop: 'Tomato', issue: 'Leaf spots', photo, leafPixels: loadMeta().parityCheck.inputBase64 });
    assert.equal(leafRequest.status, 201);
    assert.equal(leafRequest.data.modelCheck.top.length, 3, 'server runs the leaf model on submitted pixels');
    const storedCheck = (await call('expert', 'records')).data.consultations.find((item) => item.id === leafRequest.data.id).modelCheck;
    assert.equal(storedCheck.top[0].label, leafRequest.data.modelCheck.top[0].label);
    assert.equal((await call('farmer', 'consultations', { crop: 'Tomato', issue: 'Leaf spots', photo, leafPixels: 'abc' })).data.modelCheck, null, 'bad pixels are ignored');
    const assistant = async (role) => {
      const response = await fetch(`${base}/api/assistant`, { method: 'POST', headers: { 'content-type': 'application/json', origin: base, ...(role && cookies[role] ? { cookie: cookies[role] } : {}) }, body: JSON.stringify({ question: 'Hello' }) });
      return response.status;
    };
    assert.equal(await assistant(null), 401, 'assistant requires sign-in');
    delete process.env.GEMINI_API_KEY;
    assert.equal(await assistant('farmer'), 503, 'signed-in request reaches the assistant');
  } finally {
    await db.dropDatabase();
    await new Promise((resolve) => server.close(resolve));
    await closeWorkflowDb();
  }
});
