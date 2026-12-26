'use client';

import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import type { Auth, User } from 'firebase/auth';
import { ApiError, createSession, type Profile, type Session } from './api';

const config = {
  apiKey: process.env.NEXT_PUBLIC_FIREBASE_API_KEY,
  authDomain: process.env.NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN,
  projectId: process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID,
  appId: process.env.NEXT_PUBLIC_FIREBASE_APP_ID,
};
/** Local development only: points sign-in at the Firebase Auth emulator. */
const emulatorUrl = process.env.NEXT_PUBLIC_FIREBASE_AUTH_EMULATOR_URL;
const configured = Boolean(config.apiKey && config.projectId);

export type AuthStatus = 'unconfigured' | 'loading' | 'signedOut' | 'signedIn' | 'unavailable';
type AuthValue = {
  status: AuthStatus;
  profile: Profile | null;
  /** From the Google account, to prefill the booking form. */
  email: string;
  signIn: () => Promise<void>;
  signOut: () => Promise<void>;
  /** Runs a call with a valid GOPU token, renewing it once if the service rejects it. */
  withToken: <T>(run: (token: string) => Promise<T>) => Promise<T>;
};

const AuthContext = createContext<AuthValue | null>(null);

export function useAuth(): AuthValue {
  const value = useContext(AuthContext);
  if (!value) throw new Error('useAuth must be used inside AuthProvider');
  return value;
}

let authPromise: Promise<Auth> | null = null;
/** Firebase is loaded on demand so visitors who only browse do not pay for it in the first bundle. */
function loadAuth(): Promise<Auth> {
  authPromise ??= (async () => {
    const [{ initializeApp }, { connectAuthEmulator, getAuth }] = await Promise.all([import('firebase/app'), import('firebase/auth')]);
    const auth = getAuth(initializeApp(config));
    if (emulatorUrl) connectAuthEmulator(auth, emulatorUrl, { disableWarnings: true });
    return auth;
  })();
  return authPromise;
}

export default function AuthProvider({ children }: { children: ReactNode }) {
  const [status, setStatus] = useState<AuthStatus>(configured ? 'loading' : 'unconfigured');
  const [profile, setProfile] = useState<Profile | null>(null);
  const [email, setEmail] = useState('');
  // Kept in memory only: Firebase persists the login, and the GOPU token is re-issued from it.
  const session = useRef<{ value: Session; expiresAt: number } | null>(null);
  const user = useRef<User | null>(null);

  const renew = useCallback(async (): Promise<string> => {
    const owner = user.current;
    if (!owner) throw new ApiError(401, 'Sign in required');
    const value = await createSession(await owner.getIdToken());
    // Signed out, or switched account, while the session was being issued.
    if (user.current !== owner) throw new ApiError(401, 'Sign in required');
    session.current = { value, expiresAt: Date.now() + (value.expiresIn - 60) * 1000 };
    setProfile(value.customer);
    setStatus('signedIn');
    return value.accessToken;
  }, []);

  useEffect(() => {
    if (!configured) return;
    let active = true;
    let unsubscribe = () => {};
    void (async () => {
      try {
        const auth = await loadAuth();
        const { onAuthStateChanged } = await import('firebase/auth');
        if (!active) return;
        unsubscribe = onAuthStateChanged(auth, (next) => {
          user.current = next;
          session.current = null;
          setProfile(null);
          setEmail(next?.email ?? '');
          if (!next) {
            setStatus('signedOut');
            return;
          }
          setStatus('loading');
          renew().catch(() => active && user.current === next && setStatus('unavailable'));
        });
      } catch {
        if (active) setStatus('unavailable');
      }
    })();
    return () => {
      active = false;
      unsubscribe();
    };
  }, [renew]);

  const signIn = useCallback(async () => {
    // Signed in with Firebase, but Identity was down when the session was requested.
    if (user.current) {
      await renew();
      return;
    }
    const auth = await loadAuth();
    const { GoogleAuthProvider, signInWithPopup } = await import('firebase/auth');
    await signInWithPopup(auth, new GoogleAuthProvider());
  }, [renew]);

  const signOut = useCallback(async () => {
    const auth = await loadAuth();
    await auth.signOut();
  }, []);

  const withToken = useCallback(async <T,>(run: (token: string) => Promise<T>): Promise<T> => {
    const current = session.current;
    const token = current && current.expiresAt > Date.now() ? current.value.accessToken : await renew();
    try {
      return await run(token);
    } catch (error) {
      if (!(error instanceof ApiError) || error.status !== 401) throw error;
      return run(await renew());
    }
  }, [renew]);

  const value = useMemo(() => ({ status, profile, email, signIn, signOut, withToken }), [status, profile, email, signIn, signOut, withToken]);
  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}
