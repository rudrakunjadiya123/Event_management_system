import { afterEach, expect, test, vi } from 'vitest';
import { loadSettings } from '../../src/config/settings';
import { createImageStorage } from '../../src/services/image-storage';

const settings = loadSettings({
  DATABASE_URL: 'postgresql://localhost/afterlight',
  DIRECT_URL: 'postgresql://localhost/afterlight',
  JWT_SECRET: 'some-credentials-for-isolated-test-only',
  FRONTEND_ORIGINS: 'http://localhost:5173',
  EVENT_IMAGE_STORAGE: 'supabase',
  SUPABASE_URL: 'https://project.supabase.co',
  SUPABASE_STORAGE_KEY: 'sb_secret_placeholder',
});
const key = '914f43d6-b03a-4c8d-9b9f-fb451769ed35.png';

afterEach(() => { vi.unstubAllGlobals(); });

test('uploads binary artwork and removes by key using server-only Supabase credentials', async () => {
  const remote = vi.fn<typeof fetch>().mockImplementation(async () => new Response('{}', { status: 200 }));
  vi.stubGlobal('fetch', remote);
  const imageStorage = createImageStorage(settings);
  const bytes = Buffer.from([0x89, 0x50, 0x4e, 0x47]);
  await imageStorage.put(key, { extension: 'png', mime: 'image/png', bytes });
  await imageStorage.remove(key);
  expect(String(remote.mock.calls[0]?.[0])).toBe('https://project.supabase.co/storage/v1/object/event-images/' + key);
  expect(remote.mock.calls[0]?.[1]).toMatchObject({
    method: 'POST', headers: { apikey: 'sb_secret_placeholder', 'Content-Type': 'image/png' }, body: Uint8Array.from(bytes),
    redirect: 'error',
  });
  expect(remote.mock.calls[1]?.[1]).toMatchObject({
    method: 'DELETE', body: JSON.stringify({ prefixes: [key] }),
  });
  expect(imageStorage.source(key)).toEqual({
    kind: 'redirect', url: 'https://project.supabase.co/storage/v1/object/public/event-images/' + key,
  });
});
