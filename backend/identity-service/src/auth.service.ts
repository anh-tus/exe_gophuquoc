import { ForbiddenException, Injectable, ServiceUnavailableException, UnauthorizedException } from '@nestjs/common';
import { PrismaService } from './prisma.service';
import { FirebaseTokenVerifier } from './firebase-token-verifier.service';
import * as jwt from 'jsonwebtoken';

type Role = 'CUSTOMER' | 'ADMIN';
type CustomerView = { customerId: string; displayName: string | null; preferredLocale: string; role: Role };

/** Admins are named by verified email so the list lives in deployment config, not in the database. */
export function roleForEmail(verifiedEmail: string | undefined, allowlist = process.env.IDENTITY_ADMIN_EMAILS): Role {
  if (!verifiedEmail) return 'CUSTOMER';
  const admins = (allowlist ?? '').split(',').map((email) => email.trim().toLowerCase()).filter(Boolean);
  return admins.includes(verifiedEmail.toLowerCase()) ? 'ADMIN' : 'CUSTOMER';
}

export const usableSecret = (secret: string | undefined): secret is string => Boolean(secret) && Buffer.byteLength(secret!, 'utf8') >= 32;

@Injectable()
export class AuthService {
  constructor(private readonly prisma: PrismaService, private readonly firebase: FirebaseTokenVerifier) {}

  private secret(): string {
    const secret = process.env.IDENTITY_JWT_SECRET;
    if (!usableSecret(secret)) throw new ServiceUnavailableException('Authentication is not configured');
    return secret;
  }

  async createSession(idToken: unknown): Promise<{ accessToken: string; tokenType: 'Bearer'; expiresIn: number; customer: CustomerView }> {
    this.secret();
    if (typeof idToken !== 'string' || idToken.length < 20 || idToken.length > 8192) throw new UnauthorizedException('Invalid credentials');
    const verified = await this.firebase.verify(idToken);
    // Anyone can type any address when registering, so it counts only once its owner opened the link.
    if (verified.provider === 'password' && !verified.verifiedEmail) throw new ForbiddenException('Email not verified');
    const role = roleForEmail(verified.verifiedEmail);
    // Someone else could register an admin's address, wait for them to open that link, then link their own Google
    // account. Only the admin's own Google account gets a token for that address. See Docs/ADR-006.
    if (role === 'ADMIN' && (verified.provider !== 'google.com' || (await this.firebase.googleEmail(verified.uid)) !== verified.verifiedEmail)) {
      throw new ForbiddenException('Google sign-in required');
    }
    const identityKey = { provider: 'FIREBASE', subject: verified.uid };
    let identity;
    try {
      identity = await this.prisma.externalIdentity.upsert({
        where: { provider_subject: identityKey },
        update: { customer: { update: { role } } },
        create: {
          ...identityKey,
          customer: { create: { displayName: verified.name?.trim().slice(0, 80) || null, role } },
        },
        include: { customer: true },
      });
    } catch (error) {
      // A concurrent first sign-in may have inserted the same Firebase subject.
      if (!error || typeof error !== 'object' || !('code' in error) || error.code !== 'P2002') throw error;
      identity = await this.prisma.externalIdentity.findUniqueOrThrow({
        where: { provider_subject: identityKey }, include: { customer: true },
      });
    }
    const customer = this.view(identity.customer);
    const expiresIn = 3600;
    const accessToken = jwt.sign(role === 'ADMIN' ? { admin: true } : {}, this.secret(), {
      algorithm: 'HS256', issuer: 'gopu-identity', audience: 'gopu-services', subject: customer.customerId, expiresIn,
    });
    return { accessToken, tokenType: 'Bearer', expiresIn, customer };
  }

  customerIdFromBearer(header: string | undefined): string {
    return this.identify(header).customerId;
  }

  /** ADMIN needs both the saved role and a session that was issued to an admin. */
  async me(header: string | undefined): Promise<CustomerView> {
    const { customerId, admin } = this.identify(header);
    const customer = await this.getCustomer(customerId);
    return admin ? customer : { ...customer, role: 'CUSTOMER' };
  }

  private identify(header: string | undefined): { customerId: string; admin: boolean } {
    this.secret();
    const match = /^Bearer ([A-Za-z0-9._~-]+)$/.exec(header ?? '');
    if (!match) throw new UnauthorizedException('Invalid credentials');
    try {
      const decoded = jwt.verify(match[1], this.secret(), { algorithms: ['HS256'], issuer: 'gopu-identity', audience: 'gopu-services' });
      if (typeof decoded === 'string' || !decoded.sub || !/^[0-9a-f-]{36}$/i.test(decoded.sub)) throw new Error('Invalid subject');
      return { customerId: decoded.sub, admin: decoded.admin === true };
    } catch {
      throw new UnauthorizedException('Invalid credentials');
    }
  }

  async getCustomer(customerId: string): Promise<CustomerView> {
    const customer = await this.prisma.customer.findUnique({ where: { id: customerId } });
    if (!customer) throw new UnauthorizedException('Invalid credentials');
    return this.view(customer);
  }

  async updateCustomer(customerId: string, update: { displayName?: string | null; preferredLocale?: 'vi' | 'en' }): Promise<CustomerView> {
    await this.getCustomer(customerId);
    const customer = await this.prisma.customer.update({ where: { id: customerId }, data: update });
    return this.view(customer);
  }

  private view(customer: { id: string; displayName: string | null; preferredLocale: string; role: Role }): CustomerView {
    return { customerId: customer.id, displayName: customer.displayName, preferredLocale: customer.preferredLocale, role: customer.role };
  }
}
