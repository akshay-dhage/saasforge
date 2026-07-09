import { PrismaClient } from '@prisma/client';

declare global {
  // eslint-disable-next-line no-var
  var __prisma: PrismaClient | undefined;
}

function createPrismaClient() {
  if (!process.env.DATABASE_URL) {
    // Important: don't crash at import time; fail at first access with a clearer message.
    // This keeps module evaluation safe until dotenv/config has run.
    // eslint-disable-next-line no-console
    console.warn(
      '[prisma] DATABASE_URL is not set yet. Ensure dotenv/config ran before Prisma initialization.',
    );
  }

  return new PrismaClient({
    log:
      process.env.NODE_ENV === 'development'
        ? ['query', 'error', 'warn']
        : ['error'],
  });
}

function getPrisma() {
  if (!global.__prisma) {
    global.__prisma = createPrismaClient();
  }
  return global.__prisma;
}

// Export a getter instead of an eagerly-instantiated PrismaClient.
// This prevents crashes where this module is imported before DATABASE_URL is available.
const prisma = new Proxy({} as unknown as PrismaClient, {
  get(_target, prop) {
    const client = getPrisma();
    // @ts-expect-error - dynamic proxy access
    return client[prop];
  },
  apply(_target, _thisArg, argArray) {
    const client = getPrisma();
    // @ts-expect-error - dynamic proxy access
    return client(...argArray);
  },
});

export { prisma };
export * from '@prisma/client';

