import { Injectable, ServiceUnavailableException, UnauthorizedException } from '@nestjs/common';
import { applicationDefault, getApps, initializeApp } from 'firebase-admin/app';
import { getAuth } from 'firebase-admin/auth';

@Injectable()
export class FirebaseTokenVerifier {
  async verify(idToken: string): Promise<{ uid: string; provider?: string; name?: string; verifiedEmail?: string }> {
    const projectId = process.env.FIREBASE_PROJECT_ID;
    if (!projectId) throw new ServiceUnavailableException('Authentication is not configured');
    // The emulator accepts unsigned tokens, so it must never be reachable from a production process.
    if (process.env.FIREBASE_AUTH_EMULATOR_HOST && process.env.NODE_ENV === 'production') throw new ServiceUnavailableException('Authentication is not configured');
    try {
      const decoded = await this.auth(projectId).verifyIdToken(idToken, true);
      if (!decoded.uid || decoded.aud !== projectId) throw new UnauthorizedException('Invalid credentials');
      return {
        uid: decoded.uid,
        provider: decoded.firebase?.sign_in_provider,
        name: typeof decoded.name === 'string' ? decoded.name : undefined,
        verifiedEmail: decoded.email_verified === true && typeof decoded.email === 'string' ? decoded.email.toLowerCase() : undefined,
      };
    } catch (error) {
      if (error instanceof UnauthorizedException) throw error;
      throw new UnauthorizedException('Invalid credentials');
    }
  }

  /** Email of the Google account linked to this user; the token carries the user's own email, which can differ. */
  async googleEmail(uid: string): Promise<string | undefined> {
    try {
      const { providerData } = await this.auth(process.env.FIREBASE_PROJECT_ID).getUser(uid);
      return providerData.find((item) => item.providerId === 'google.com')?.email?.toLowerCase();
    } catch {
      throw new UnauthorizedException('Invalid credentials');
    }
  }

  private auth(projectId: string | undefined) {
    return getAuth(getApps().find((item) => item.name === 'gopu-identity') ?? initializeApp({ credential: applicationDefault(), projectId }, 'gopu-identity'));
  }
}
