import { BadGatewayException, BadRequestException, Logger, PayloadTooLargeException, ServiceUnavailableException } from '@nestjs/common';
import { AwsClient } from 'aws4fetch';
import { randomUUID } from 'node:crypto';
import type { IncomingMessage } from 'node:http';

/** `PHOTO_PUBLIC_URL` is where anyone can read the bucket. See Docs/ADR-004-listing-photos.md. */
const PHOTO_ENV = ['R2_ENDPOINT', 'R2_PHOTO_BUCKET', 'R2_ACCESS_KEY_ID', 'R2_SECRET_ACCESS_KEY', 'PHOTO_PUBLIC_URL'];
const MAX_BYTES = 5 * 1024 * 1024;
const logger = new Logger('Photos');

/** Photo upload is optional, but half a configuration is a mistake: all of its names, or none. */
export const photoEnv = () => (PHOTO_ENV.some((name) => process.env[name]?.trim()) ? PHOTO_ENV : []);

async function read(request: IncomingMessage): Promise<Buffer> {
  if (Number(request.headers['content-length']) > MAX_BYTES) throw new PayloadTooLargeException('Photo is larger than 5 MB');
  const parts: Buffer[] = [];
  let size = 0;
  for await (const part of request as AsyncIterable<Buffer>) {
    size += part.length;
    if (size > MAX_BYTES) throw new PayloadTooLargeException('Photo is larger than 5 MB');
    parts.push(part);
  }
  return Buffer.concat(parts);
}

/** Looks at the bytes: the declared type and file name are only claims. */
function kindOf(photo: Buffer): { type: string; extension: string } {
  const start = photo.toString('latin1', 0, 12);
  if (start.startsWith('\xff\xd8\xff')) return { type: 'image/jpeg', extension: 'jpg' };
  if (start.startsWith('\x89PNG\r\n\x1a\n')) return { type: 'image/png', extension: 'png' };
  if (start.startsWith('RIFF') && start.endsWith('WEBP')) return { type: 'image/webp', extension: 'webp' };
  throw new BadRequestException('Photo must be JPEG, PNG or WebP');
}

/** Every upload gets a new name, so a photo can be cached for good. */
export async function savePhoto(request: IncomingMessage): Promise<{ url: string }> {
  const [endpoint, bucket, accessKeyId, secretAccessKey, publicUrl] = PHOTO_ENV.map((name) => process.env[name]?.trim() ?? '');
  if (!endpoint || !bucket || !accessKeyId || !secretAccessKey || !publicUrl) throw new ServiceUnavailableException('Photo storage is not configured');
  const photo = await read(request);
  const { type, extension } = kindOf(photo);
  const key = `listings/${randomUUID()}.${extension}`;
  const client = new AwsClient({ accessKeyId, secretAccessKey, service: 's3', region: 'auto', retries: 1 });
  let status: number | string;
  try {
    const response = await client.fetch(`${endpoint.replace(/\/+$/, '')}/${bucket}/${key}`, {
      method: 'PUT', body: new Uint8Array(photo), signal: AbortSignal.timeout(20_000),
      headers: { 'content-type': type, 'cache-control': 'public, max-age=31536000, immutable' },
    });
    if (response.ok) return { url: `${publicUrl.replace(/\/+$/, '')}/${key}` };
    status = response.status;
  } catch (error) {
    status = error instanceof Error ? error.name : 'unknown';
  }
  logger.error(`The bucket did not take a photo: ${status}`);
  throw new BadGatewayException('Photo storage did not accept the photo');
}
