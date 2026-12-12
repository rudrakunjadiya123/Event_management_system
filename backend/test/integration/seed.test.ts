import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import bcrypt from 'bcrypt';
import { expect, test } from 'vitest';
import { db } from './support';

const run = promisify(execFile);
const firstPassword = 'an isolated admin password';

function seed(env: NodeJS.ProcessEnv) {
  return run(process.execPath, ['--import', 'tsx', 'prisma/seed.ts'], {
    env: {
      ...process.env,
      DATABASE_URL: process.env.TEST_DATABASE_URL,
      DIRECT_URL: process.env.TEST_DATABASE_URL,
      BCRYPT_ROUNDS: '10',
      ADMIN_EMAIL: '',
      ADMIN_PASSWORD: '',
      ADMIN_NAME: '',
      SEED_DEMO: '',
      ...env,
    },
    timeout: 12_000,
  });
}

test('provisions an administrator, rotates the password and rejects promotion of a normal account', async () => {
  const admin = { ADMIN_EMAIL: ' ADMIN@example.test ', ADMIN_NAME: 'Test Organizer', ADMIN_PASSWORD: firstPassword };
  await seed(admin);
  const before = await db.user.findUniqueOrThrow({ where: { email: 'admin@example.test' } });
  expect(before).toMatchObject({ role: 'ADMIN', name: 'Test Organizer' });
  expect(await bcrypt.compare(firstPassword, before.passwordHash)).toBe(true);

  const newPassword = 'a revised admin password';
  await seed({ ...admin, ADMIN_PASSWORD: newPassword });
  const after = await db.user.findUniqueOrThrow({ where: { id: before.id } });
  expect(await bcrypt.compare(newPassword, after.passwordHash)).toBe(true);

  const member = await db.user.create({
    data: { email: 'member@example.test', name: 'Member', passwordHash: 'original' },
  });
  await expect(seed({ ...admin, ADMIN_EMAIL: member.email })).rejects.toMatchObject({
    stderr: expect.stringContaining('existing normal user'),
  });
  const unchanged = await db.user.findUniqueOrThrow({ where: { id: member.id } });
  expect(unchanged).toMatchObject({ role: 'USER', passwordHash: 'original' });
}, 16_000);

test('inserts sample events only on request and preserves edits across runs', async () => {
  await seed({});
  expect(await db.event.count()).toBe(0);
  await seed({ SEED_DEMO: 'true' });
  const examples = await db.event.findMany();
  expect(examples.length).toBeGreaterThanOrEqual(4);
  expect(examples.every((event) => event.startsAt > new Date())).toBe(true);
  const example = examples[0]!;
  await db.event.update({ where: { id: example.id }, data: { name: 'Saved editing decision' } });
  await seed({ SEED_DEMO: 'true' });
  expect(await db.event.count()).toBe(examples.length);
  expect((await db.event.findUniqueOrThrow({ where: { id: example.id } })).name).toBe('Saved editing decision');
}, 16_000);
