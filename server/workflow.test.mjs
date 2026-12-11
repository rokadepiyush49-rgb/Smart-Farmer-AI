import test from 'node:test';
import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import { randomUUID } from 'node:crypto';

test('MongoDB roles complete consultation and harvest workflows', async () => {
  process.env.MONGODB_DATABASE = `smart_farmer_test_${randomUUID().replaceAll('-', '')}`;
  const { workflowDb, closeWorkflowDb, hashPassword, workflowMiddleware } = await import('./workflow.mjs');
  const db = await workflowDb();
  const password = 'test-password-123';
  const accounts = {};
  for (const role of ['farmer', 'expert', 'factory', 'admin']) {
    accounts[role] = { id: randomUUID(), email: `${role}@example.test`, name: role, role, passwordHash: await hashPassword(password) };
    await db.collection('users').insertOne(accounts[role]);
  }
  const server = createServer((req, res) => workflowMiddleware(req, res, () => { res.statusCode = 404; res.end(); }));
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
    return { status: response.status, data: await response.json() };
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
    assert.equal((await call('expert', 'records')).data.consultations[0].photo, photo);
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
    assert.equal((await call('farmer', 'farm', { farm: { village: 'Wardha', area: 2, soil: 'Black', crop: 'Wheat', previousCrop: 'Rice', sownOn: '2026-12-01', irrigation: 'Well', soilPh: 7.1, soilTestDate: '2026-12-01' } })).status, 200);
    assert.equal((await call('farmer', 'me')).data.user.farm.village, 'Wardha');
    assert.equal((await call('farmer', 'me')).data.user.farm.soilPh, 7.1);
    assert.equal((await call('farmer', 'farm', { farm: { village: 'Wardha', area: 2, soil: 'Black', crop: 'Wheat', previousCrop: 'Rice', sownOn: '2026-12-01', soilPh: 15 } })).status, 400);
  } finally {
    await db.dropDatabase();
    await new Promise((resolve) => server.close(resolve));
    await closeWorkflowDb();
  }
});
