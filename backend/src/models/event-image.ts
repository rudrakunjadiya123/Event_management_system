import { AppError } from './errors';

export const maxImageBytes = 5 * 1024 * 1024;
export const imageKeyFormat = /^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}\.(?:jpg|png|webp)$/;
export const eventImagePath = '/api/event-images';

const pngSignature = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
const formats = [
  {
    extension: 'jpg', mime: 'image/jpeg',
    matches: (bytes: Buffer) => bytes.length >= 5 && bytes[0] === 0xff && bytes[1] === 0xd8 &&
      bytes[2] === 0xff && bytes.at(-2) === 0xff && bytes.at(-1) === 0xd9,
  },
  {
    extension: 'png', mime: 'image/png',
    matches: (bytes: Buffer) => bytes.length >= 33 && bytes.subarray(0, 8).equals(pngSignature) &&
      bytes.toString('ascii', 12, 16) === 'IHDR',
  },
  {
    extension: 'webp', mime: 'image/webp',
    matches: (bytes: Buffer) => bytes.length >= 16 && bytes.toString('ascii', 0, 4) === 'RIFF' &&
      bytes.toString('ascii', 8, 12) === 'WEBP',
  },
] as const;

export type EventImage = Pick<(typeof formats)[number], 'extension' | 'mime'> & { bytes: Buffer };

export function validateEventImage(file: Express.Multer.File | undefined): EventImage | undefined {
  if (!file) return;
  const format = formats.find((format) => format.mime === file.mimetype && format.matches(file.buffer));
  if (!format) throw new AppError(400, 'INVALID_IMAGE', 'Choose a valid JPEG, PNG or WebP image.');
  return { extension: format.extension, mime: format.mime, bytes: file.buffer };
}
