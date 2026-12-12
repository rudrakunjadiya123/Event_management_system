import type { RequestHandler } from 'express';
import multer from 'multer';
import { AppError } from '../models/errors';
import { maxImageBytes } from '../models/event-image';

const upload = multer({
  storage: multer.memoryStorage(),
  limits: { files: 1, fields: 1, fieldSize: 16 * 1024, fileSize: maxImageBytes + 1 },
}).single('image');

export const parseEventMultipart: RequestHandler = (request, response, next) => {
  if (!request.is('multipart/form-data')) {
    next();
    return;
  }

  upload(request, response, (error: unknown) => {
    if ((error instanceof multer.MulterError && error.code === 'LIMIT_FILE_SIZE') ||
        (request.file && request.file.size > maxImageBytes)) {
      next(new AppError(413, 'IMAGE_TOO_LARGE', 'Choose an image up to 5 MB.'));
      return;
    }
    if (error || typeof request.body?.event !== 'string' || Object.keys(request.body).length !== 1) {
      next(new AppError(400, 'INVALID_EVENT_UPLOAD', 'Send event details and one image file.'));
      return;
    }
    try {
      request.body = JSON.parse(request.body.event);
    } catch {
      next(new AppError(400, 'INVALID_JSON', 'Send valid JSON event details.'));
      return;
    }
    next();
  });
};
