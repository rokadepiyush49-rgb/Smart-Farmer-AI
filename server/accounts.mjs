import { randomBytes, randomUUID } from 'node:crypto';
import { writeFile, access, mkdir } from 'node:fs/promises';
import { homedir } from 'node:os';
import { join } from 'node:path';
import { workflowDb, hashPassword } from './workflow.mjs';

const db = await workflowDb();
const action = process.argv[2];
const credentialDir = join(homedir(), '.smart-farmer-ai');
const output = join(credentialDir, 'demo-credentials.json');
await mkdir(credentialDir, { recursive: true });

if (action === 'seed') {
  const missing = [];
  for (const role of ['farmer', 'expert', 'factory', 'admin']) {
    if (!await db.collection('users').findOne({ email: `${role}@smart-farmer.local` })) missing.push(role);
  }
  if (missing.length) {
    try { await access(output); throw new Error('Credentials file exists; move it to a private backup before seeding missing demo accounts.'); }
    catch (error) { if (error.code !== 'ENOENT') throw error; }
  }
  const credentials = [];
  for (const role of missing) {
    const email = `${role}@smart-farmer.local`;
    const password = randomBytes(18).toString('base64url');
    await db.collection('users').insertOne({ id: randomUUID(), email, name: `Demo ${role}`, role, passwordHash: await hashPassword(password), createdAt: new Date() });
    credentials.push({ role, email, password });
  }
  if (credentials.length) {
    await writeFile(output, JSON.stringify(credentials, null, 2), { mode: 0o600, flag: 'wx' }).catch(() => {
      throw new Error('Credentials file exists. No credentials overwritten; use reset to set a new password for an existing account.');
    });
  }
  process.stdout.write(credentials.length ? `Created ${credentials.length} demo accounts. New credentials are in ${output}.\n` : 'All four demo accounts already exist; credentials were not changed.\n');
} else if (action === 'rotate') {
  const credentials = [];
  for (const role of ['farmer', 'expert', 'factory', 'admin']) {
    const email = `${role}@smart-farmer.local`;
    const account = await db.collection('users').findOne({ email, role });
    if (!account) throw new Error(`Missing ${role} demo account. Run seed first.`);
    credentials.push({ role, email, password: randomBytes(18).toString('base64url') });
  }
  await writeFile(output, JSON.stringify(credentials, null, 2), { mode: 0o600 });
  for (const account of credentials) {
    await db.collection('users').updateOne({ email: account.email }, { $set: { passwordHash: await hashPassword(account.password) } });
  }
  await db.collection('sessions').deleteMany({ userId: { $in: (await db.collection('users').find({ email: { $in: credentials.map((item) => item.email) } }, { projection: { id: 1 } }).toArray()).map((item) => item.id) } });
  process.stdout.write(`Rotated four demo passwords. Current credentials are in ${output}.\n`);
} else if (action === 'reset') {
  const email = String(process.argv[3] || '').toLowerCase();
  const user = await db.collection('users').findOne({ email });
  if (!user) throw new Error('Account not found.');
  const password = randomBytes(18).toString('base64url');
  await db.collection('users').updateOne({ id: user.id }, { $set: { passwordHash: await hashPassword(password) } });
  await db.collection('sessions').deleteMany({ userId: user.id });
  const file = join(credentialDir, 'password-reset.json');
  await writeFile(file, JSON.stringify({ email, password }, null, 2), { mode: 0o600 });
  process.stdout.write(`Password reset. New credential is in ${file}.\n`);
} else {
  process.stderr.write('Usage: node server/accounts.mjs seed | rotate | reset email@example.com\n');
  process.exitCode = 1;
}
process.exit();
