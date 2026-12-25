import { useCallback, useEffect, useRef, useState } from 'react';
import { initializeApp } from 'firebase/app';
import { connectAuthEmulator, getAuth, GoogleAuthProvider, onAuthStateChanged, signInWithPopup, signOut, type User } from 'firebase/auth';
import { ApiError, createSession, type Session } from './api';

const env = import.meta.env;
const configured = Boolean(env.VITE_FIREBASE_API_KEY && env.VITE_FIREBASE_PROJECT_ID);
const auth = configured
  ? getAuth(initializeApp({ apiKey: env.VITE_FIREBASE_API_KEY, authDomain: env.VITE_FIREBASE_AUTH_DOMAIN, projectId: env.VITE_FIREBASE_PROJECT_ID, appId: env.VITE_FIREBASE_APP_ID }))
  : null;
// Local development only.
if (auth && env.VITE_FIREBASE_AUTH_EMULATOR_URL) connectAuthEmulator(auth, env.VITE_FIREBASE_AUTH_EMULATOR_URL, { disableWarnings: true });

export type SessionStatus = 'unconfigured' | 'loading' | 'signedOut' | 'unavailable' | 'forbidden' | 'admin';
export type Run = <T>(action: (token: string) => Promise<T>) => Promise<T>;

export function useSession() {
  const [status, setStatus] = useState<SessionStatus>(auth ? 'loading' : 'unconfigured');
  const [name, setName] = useState('');
  const user = useRef<User | null>(null);
  const session = useRef<{ value: Session; expiresAt: number } | null>(null);

  const renew = useCallback(async () => {
    const owner = user.current;
    if (!owner) throw new ApiError(401, 'Sign in required');
    const value = await createSession(await owner.getIdToken());
    if (user.current !== owner) throw new ApiError(401, 'Sign in required');
    session.current = { value, expiresAt: Date.now() + (value.expiresIn - 60) * 1000 };
    setName(value.customer.displayName ?? '');
    setStatus(value.customer.role === 'ADMIN' ? 'admin' : 'forbidden');
    return value.accessToken;
  }, []);

  const retry = useCallback(() => {
    setStatus('loading');
    renew().catch(() => setStatus('unavailable'));
  }, [renew]);

  useEffect(() => {
    if (!auth) return;
    return onAuthStateChanged(auth, (next) => {
      user.current = next;
      session.current = null;
      if (next) retry();
      else setStatus('signedOut');
    });
  }, [retry]);

  const run: Run = useCallback(async (action) => {
    const current = session.current;
    const token = current && current.expiresAt > Date.now() ? current.value.accessToken : await renew();
    try {
      return await action(token);
    } catch (error) {
      if (!(error instanceof ApiError) || error.status !== 401) throw error;
      return action(await renew());
    }
  }, [renew]);

  return {
    status,
    name,
    run,
    retry,
    signIn: async () => {
      if (auth) await signInWithPopup(auth, new GoogleAuthProvider());
    },
    signOut: async () => {
      if (auth) await signOut(auth);
    },
  };
}
