import { createHash, timingSafeEqual } from 'node:crypto';
import { ForbiddenException, ServiceUnavailableException, UnauthorizedException } from '@nestjs/common';

export function requireKey(provided: string | undefined, configured: string | undefined): void {
  if (!provided || !configured) throw new UnauthorizedException();
  const a = createHash('sha256').update(provided).digest();
  const b = createHash('sha256').update(configured).digest();
  if (!timingSafeEqual(a, b)) throw new UnauthorizedException();
}

/** Admin access: a server-side script key, or a signed-in GOPU admin verified by Identity. */
export async function requireAdmin(key: string | undefined, authorization: string | undefined): Promise<void> {
  if (key) return requireKey(key, process.env.SUPPLY_ADMIN_KEY);
  if (!authorization?.startsWith('Bearer ')) throw new UnauthorizedException();
  const origin = process.env.IDENTITY_SERVICE_URL;
  if (!origin) throw new ServiceUnavailableException('Identity service is not configured');
  let response: Response;
  try {
    response = await fetch(new URL('/v1/auth/me', origin), { headers: { authorization }, signal: AbortSignal.timeout(5000) });
  } catch { throw new ServiceUnavailableException('Identity service unavailable'); }
  if (!response.ok) throw new UnauthorizedException();
  const profile = await response.json() as { role?: string };
  if (profile.role !== 'ADMIN') throw new ForbiddenException('Admin access required');
}
