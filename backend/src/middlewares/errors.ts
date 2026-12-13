import { Prisma } from '@prisma/client';
import type { ErrorRequestHandler } from 'express';
import { AppError } from '../models/errors';

function mapError(error: unknown): AppError {
  if (error instanceof AppError) return error;
  if (error instanceof Prisma.PrismaClientKnownRequestError) {
    if (error.code === 'P2025') return new AppError(404, 'NOT_FOUND', 'The requested record was not found.');
    if (error.code === 'P2002') {
      const target = error.meta?.target;
      if (Array.isArray(target) && target.includes('email')) {
        return new AppError(409, 'EMAIL_IN_USE', 'That email is already registered.');
      }
      if (Array.isArray(target) && target.includes('eventCode')) {
        return new AppError(409, 'DUPLICATE_EVENT_CODE', 'That event code is already in use.');
      }
      return new AppError(409, 'CONFLICT', 'The requested change conflicts with an existing record.');
    }
    if (error.code === 'P2034' || error.code === 'P2028') {
      return new AppError(409, 'RETRY_TRANSACTION', 'The request could not be completed. Please try again.');
    }
  }
  if (error && typeof error === 'object' && 'type' in error) {
    if (error.type === 'entity.parse.failed') return new AppError(400, 'INVALID_JSON', 'Send a valid JSON request.');
    if (error.type === 'entity.too.large') return new AppError(413, 'BODY_TOO_LARGE', 'This request body is too large.');
    if (error.type === 'charset.unsupported' || error.type === 'encoding.unsupported') {
      return new AppError(415, 'UNSUPPORTED_BODY_FORMAT', 'Send JSON as UTF-8 with a supported content encoding.');
    }
  }
  return new AppError(500, 'INTERNAL_ERROR', 'Something went wrong. Please try again.');
}

export const sendError: ErrorRequestHandler = (cause, request, response, next) => {
  if (response.headersSent) {
    next(cause);
    return;
  }
  const error = mapError(cause);
  if (error.status === 500) console.error('Request failed', { method: request.method, code: error.code });
  response.status(error.status).json({ error: { code: error.code, message: error.message, fields: error.fields } });
};
