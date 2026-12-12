import { PrismaClient } from '@prisma/client';
import bcrypt from 'bcrypt';
import { config } from 'dotenv';
import { z } from 'zod';
import { registerSchema } from '../src/models/auth';
import { createEventSchema } from '../src/models/event';

config({ quiet: true });

const demoEvents = [
  ['AL-MUSIC', 'Strings Under the Stars', 'Nila Courtyard, Bengaluru', 'Concert', '950.00', 48, 6],
  ['AL-STAGE', 'The Paper Lantern', 'Ananta Playhouse, Bengaluru', 'Theatre', '750.00', 32, 10],
  ['AL-FOOD', 'The Sunday Table', 'Mango House, Bengaluru', 'Food & drink', '1200.00', 24, 13],
  ['AL-ARTS', 'Clay and Conversation', 'Studio Juniper, Bengaluru', 'Arts', '1400.00', 16, 17],
  ['AL-SPORT', 'First Light Run', 'Cubbon Park, Bengaluru', 'Sports', '450.00', 90, 20],
  ['AL-TALK', 'The Good Cities Forum', 'The White Hall, Bengaluru', 'Conference', '650.00', 0, 26],
] as const;

class SeedError extends Error {}

async function main() {
  const { ADMIN_EMAIL, ADMIN_PASSWORD, ADMIN_NAME, SEED_DEMO, BCRYPT_ROUNDS } = process.env;
  const demo = SEED_DEMO === 'true';
  const shouldProvision = Boolean(ADMIN_EMAIL || ADMIN_PASSWORD || ADMIN_NAME);
  if (!shouldProvision && !demo) {
    console.info('No seed actions selected.');
    return;
  }

  const db = new PrismaClient();
  try {
    if (shouldProvision) {
      const profile = registerSchema.safeParse({
        email: ADMIN_EMAIL,
        password: ADMIN_PASSWORD,
        name: ADMIN_NAME || 'Afterlight Admin',
      });
      const rounds = z.coerce.number().int().min(10).max(14).default(12).safeParse(BCRYPT_ROUNDS);
      if (!profile.success || !rounds.success) {
        throw new SeedError('Set a valid ADMIN_EMAIL, a strong ADMIN_PASSWORD and valid BCRYPT_ROUNDS.');
      }
      const { password, ...fields } = profile.data;
      const passwordHash = await bcrypt.hash(password, rounds.data);
      await db.$transaction(async (tx) => {
        const existing = await tx.user.findUnique({ where: { email: fields.email } });
        if (existing?.role === 'USER') throw new SeedError('An existing normal user cannot be promoted by the seed command.');
        if (existing) {
          await tx.user.update({
            where: { id: existing.id, role: 'ADMIN' },
            data: { name: fields.name, passwordHash },
          });
          await tx.refreshToken.updateMany({ where: { userId: existing.id, revokedAt: null }, data: { revokedAt: new Date() } });
        } else {
          await tx.user.create({ data: { ...fields, passwordHash, role: 'ADMIN' } });
        }
      }, { isolationLevel: 'ReadCommitted' });
      console.info('Administrator provisioned.');
    }
    if (demo) {
      const starts = new Date();
      starts.setUTCHours(13, 30, 0, 0);
      const result = await db.event.createMany({
        data: demoEvents.map(([eventCode, name, venue, category, ticketPrice, availableSeats, days]) => {
          const startsAt = new Date(starts);
          startsAt.setUTCDate(startsAt.getUTCDate() + days);
          return {
            ...createEventSchema.parse({ eventCode, name, venue, category, ticketPrice, availableSeats, startsAt: startsAt.toISOString() }),
            capacity: availableSeats,
          };
        }),
        skipDuplicates: true,
      });
      console.info('%d demonstration events inserted.', result.count);
    }
  } finally {
    await db.$disconnect();
  }
}

void main().catch((error: unknown) => {
  console.error(error instanceof SeedError ? error.message : 'Seed failed. Check the database connection, migration and environment.');
  process.exitCode = 1;
});
