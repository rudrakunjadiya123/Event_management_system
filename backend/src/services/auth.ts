import { randomUUID } from 'node:crypto';
import type { Prisma, PrismaClient } from '@prisma/client';
import bcrypt from 'bcrypt';
import type { Settings } from '../config/settings';
import type { Credentials, Registration } from '../models/auth';
import { AppError } from '../models/errors';
import { hashRefresh, makeRefresh, refreshLifetimeMs, signAccess } from '../utils/tokens';

const publicFields = { id: true, email: true, name: true, role: true } as const;
export type PublicUser = Prisma.UserGetPayload<{ select: typeof publicFields }>;

const demoProfiles = {
  USER: { email: 'demo-user@afterlight.app', name: 'Demo Member', role: 'USER' as const },
  ADMIN: { email: 'demo-admin@afterlight.app', name: 'Demo Admin', role: 'ADMIN' as const },
};

const invalidCredentials = () => new AppError(401, 'INVALID_CREDENTIALS', 'Email or password is incorrect.');
const invalidSession = () => new AppError(401, 'INVALID_SESSION', 'Please log in again.');

export function authService(db: PrismaClient, settings: Settings) {
  const dummyPassword = makeRefresh();
  let dummyHash: Promise<string> | undefined;

  async function issueSession(tx: Prisma.TransactionClient, user: PublicUser, familyId: string, now = new Date()) {
    const refreshToken = makeRefresh();
    await tx.refreshToken.create({
      data: { userId: user.id, familyId, tokenHash: hashRefresh(refreshToken), expiresAt: new Date(now.getTime() + refreshLifetimeMs) },
    });
    return { user, accessToken: signAccess(user.id, settings.JWT_SECRET), refreshToken };
  }

  async function lockTokenOwner(tx: Prisma.TransactionClient, rawToken: string) {
    const tokenHash = hashRefresh(rawToken);
    const row = await tx.refreshToken.findUnique({ where: { tokenHash }, select: { userId: true } });
    if (!row) return null;

    // Serialize a family's rotations, replay revocations and logout before re-reading token state.
    await tx.$queryRaw`SELECT id FROM "User" WHERE id = ${row.userId}::uuid FOR UPDATE`;
    return await tx.refreshToken.findUnique({
      where: { tokenHash },
      include: { user: { select: publicFields } },
    });
  }

  async function revokeFamily(tx: Prisma.TransactionClient, userId: string, familyId: string, revokedAt = new Date()) {
    await tx.refreshToken.updateMany({ where: { userId, familyId, revokedAt: null }, data: { revokedAt } });
  }

  return {
    async register(input: Registration) {
      const { password, ...profile } = input;
      const passwordHash = await bcrypt.hash(password, settings.BCRYPT_ROUNDS);
      return await db.$transaction(async (tx) => {
        const user = await tx.user.create({ data: { ...profile, passwordHash }, select: publicFields });
        return await issueSession(tx, user, randomUUID());
      });
    },

    async login(input: Credentials) {
      const record = await db.user.findUnique({
        where: { email: input.email },
        select: { ...publicFields, passwordHash: true },
      });
      const hash = record?.passwordHash ?? await (dummyHash ??= bcrypt.hash(dummyPassword, settings.BCRYPT_ROUNDS));
      if (!(await bcrypt.compare(input.password, hash)) || !record) throw invalidCredentials();
      const { id, name, email, role } = record;
      return await issueSession(db, { id, name, email, role }, randomUUID());
    },

    async demoLogin(role: 'USER' | 'ADMIN') {
      const profile = demoProfiles[role];
      const existing = await db.user.findUnique({ where: { email: profile.email }, select: publicFields });
      if (existing && existing.role === profile.role) {
        return await issueSession(db, existing, randomUUID());
      }
      const passwordHash = await bcrypt.hash(makeRefresh(), settings.BCRYPT_ROUNDS);
      return await db.$transaction(async (tx) => {
        const user = await tx.user.upsert({
          where: { email: profile.email },
          create: { ...profile, passwordHash },
          update: { role: profile.role },
          select: publicFields,
        });
        return await issueSession(tx, user, randomUUID());
      });
    },

    async refresh(rawToken: string | undefined) {
      if (!rawToken) throw invalidSession();
      const result = await db.$transaction(async (tx) => {
        const token = await lockTokenOwner(tx, rawToken);
        const now = new Date();
        if (!token) return null;
        if (token.revokedAt) {
          await revokeFamily(tx, token.userId, token.familyId, now);
          return null;
        }
        if (token.expiresAt <= now) return null;
        await tx.refreshToken.update({ where: { id: token.id }, data: { revokedAt: now } });
        return await issueSession(tx, token.user, token.familyId, now);
      });
      // Report a rejected replay after its family revocation has committed.
      if (!result) throw invalidSession();
      return result;
    },

    async logout(rawToken: string | undefined) {
      if (!rawToken) return;
      await db.$transaction(async (tx) => {
        const token = await lockTokenOwner(tx, rawToken);
        if (token) await revokeFamily(tx, token.userId, token.familyId);
      });
    },

    async user(userId: string) {
      return await db.user.findUnique({ where: { id: userId }, select: publicFields });
    },
  };
}

export type AuthService = ReturnType<typeof authService>;
