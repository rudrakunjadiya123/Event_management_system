import { Router } from 'express';
import { AppError } from '../models/errors';
import { imageKeyFormat } from '../models/event-image';
import type { ImageStorage } from '../services/image-storage';

export function eventImagesRouter(storage: ImageStorage) {
  const router = Router();
  router.get('/:key', (request, response, next) => {
    const { key } = request.params;
    if (!imageKeyFormat.test(key)) throw new AppError(404, 'IMAGE_NOT_FOUND', 'This event image could not be found.');

    const source = storage.source(key);
    if (source.kind === 'redirect') {
      response.set('Cache-Control', 'public, max-age=86400').redirect(source.url);
      return;
    }

    response.sendFile(key, { root: source.directory }, (error?: Error & { status?: number }) => {
      if (error?.status === 404) next(new AppError(404, 'IMAGE_NOT_FOUND', 'This event image could not be found.'));
      else if (error) next(error);
    });
  });
  return router;
}
