import { mkdir, rm, writeFile } from 'node:fs/promises';
import { join, resolve } from 'node:path';
import type { Settings } from '../config/settings';
import type { EventImage } from '../models/event-image';

type ImageSource = { kind: 'file'; directory: string } | { kind: 'redirect'; url: string };

export interface ImageStorage {
  put(key: string, image: EventImage): Promise<void>;
  remove(key: string): Promise<void>;
  source(key: string): ImageSource;
}

function filesystemStorage(directory: string): ImageStorage {
  const root = resolve(directory);
  return {
    async put(key, image) {
      await mkdir(root, { recursive: true });
      await writeFile(join(root, key), image.bytes, { flag: 'wx' });
    },
    async remove(key) {
      await rm(join(root, key), { force: true });
    },
    source: () => ({ kind: 'file', directory: root }),
  };
}

function supabaseStorage(project: string, secret: string, bucket: string): ImageStorage {
  const api = new URL('/storage/v1/object/', project);
  const headers: Record<string, string> = { apikey: secret };
  // Legacy service-role keys are JWTs. Supabase's newer secret keys use the apikey header.
  if (!secret.startsWith('sb_secret_')) headers.Authorization = 'Bearer ' + secret;

  return {
    async put(key, image) {
      const result = await fetch(new URL(bucket + '/' + key, api), {
        method: 'POST',
        headers: { ...headers, 'Content-Type': image.mime, 'Cache-Control': 'max-age=86400', 'x-upsert': 'false' },
        body: Uint8Array.from(image.bytes),
        signal: AbortSignal.timeout(10_000),
        redirect: 'error',
      });
      if (!result.ok) throw new Error('Image storage rejected the upload.');
    },
    async remove(key) {
      const result = await fetch(new URL(bucket, api), {
        method: 'DELETE',
        headers: { ...headers, 'Content-Type': 'application/json' },
        body: JSON.stringify({ prefixes: [key] }),
        signal: AbortSignal.timeout(3_000),
        redirect: 'error',
      });
      if (!result.ok && result.status !== 404) throw new Error('Image storage rejected the removal.');
    },
    source(key) {
      return { kind: 'redirect', url: new URL('public/' + bucket + '/' + key, api).href };
    },
  };
}

export function createImageStorage(settings: Settings): ImageStorage {
  if (settings.EVENT_IMAGE_STORAGE === 'filesystem') return filesystemStorage(settings.EVENT_IMAGE_DIRECTORY);

  const { SUPABASE_URL, SUPABASE_STORAGE_KEY, SUPABASE_IMAGE_BUCKET } = settings;
  if (!SUPABASE_URL || !SUPABASE_STORAGE_KEY) throw new Error('Supabase image storage is missing its server configuration.');
  return supabaseStorage(SUPABASE_URL, SUPABASE_STORAGE_KEY, SUPABASE_IMAGE_BUCKET);
}
