'use client';

import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import type { Auth, User, UserCredential } from 'firebase/auth';
import type { Lang } from '../app/catalog';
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

/**
 * `unverified`: registered with a password, but the link in the email was not opened yet.
 * `googleOnly`: this email may not use a password, see Docs/ADR-006.
 */
export type AuthStatus = 'unconfigured' | 'loading' | 'signedOut' | 'unverified' | 'googleOnly' | 'signedIn' | 'unavailable';
export const MIN_PASSWORD = 8;

/** What the sign-in dialog can do. Firebase errors pass through with their `code`. */
export type AccountActions = {
  withGoogle: () => Promise<void>;
  withPassword: (email: string, password: string) => Promise<void>;
  /** False when the account exists but the verification email could not be sent. */
  register: (name: string, email: string, password: string, lang: Lang) => Promise<boolean>;
  sendVerification: (lang: Lang) => Promise<void>;
  /** True once the link was opened; the customer is then signed in. */
  checkVerified: () => Promise<boolean>;
  resetPassword: (email: string, lang: Lang) => Promise<void>;
  retry: () => Promise<void>;
  close: () => void;
};
type AuthValue = {
  status: AuthStatus;
  profile: Profile | null;
  /** From the signed-in account, to prefill the booking form. */
  email: string;
  /** Opens the sign-in dialog, or tries again when only the GOPU session is missing. */
  signIn: () => Promise<void>;
  asking: boolean;
  account: AccountActions;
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

/** Identity knows the account but will not open a session for it yet. */
const isForbidden = (error: unknown) => error instanceof ApiError && error.status === 403;

let authPromise: Promise<Auth> | null = null;
/** Firebase is loaded on demand so visitors who only browse do not pay for it in the first bundle. */
function loadAuth(): Promise<Auth> {
  authPromise ??= (async () => {
    const [{ initializeApp }, { connectAuthEmulator, getAuth }] = await Promise.all([import('firebase/app'), import('firebase/auth')]);
    const auth = getAuth(initializeApp(config));
    if (emulatorUrl) connectAuthEmulator(auth, emulatorUrl, { disableWarnings: true });
    return auth;
  })();
  // A dropped connection must not stop the next attempt.
  authPromise.catch(() => { authPromise = null; });
  return authPromise;
}

export default function AuthProvider({ children }: { children: ReactNode }) {
  const [status, setStatus] = useState<AuthStatus>(configured ? 'loading' : 'unconfigured');
  const [profile, setProfile] = useState<Profile | null>(null);
  const [email, setEmail] = useState('');
  const [asking, setAsking] = useState(false);
  const [attempt, setAttempt] = useState(0);
  // Kept in memory only: Firebase persists the login, and the GOPU token is re-issued from it.
  const session = useRef<{ value: Session; expiresAt: number } | null>(null);
  const user = useRef<User | null>(null);

  const renew = useCallback(async (): Promise<string> => {
    const owner = user.current;
    if (!owner) throw new ApiError(401, 'Sign in required');
    const issue = (fresh: boolean) => owner.getIdToken(fresh).then(createSession);
    let value: Session;
    try {
      value = await issue(false).catch((error) => {
        // Verified since this token was issued, for example in the tab the link opened.
        if (isForbidden(error) && owner.emailVerified) return issue(true);
        throw error;
      });
    } catch (error) {
      if (isForbidden(error) && user.current === owner) setStatus(owner.emailVerified ? 'googleOnly' : 'unverified');
      throw error;
    }
    // Signed out, or switched account, while the session was being issued.
    if (user.current !== owner) throw new ApiError(401, 'Sign in required');
    session.current = { value, expiresAt: Date.now() + (value.expiresIn - 60) * 1000 };
    setProfile(value.customer);
    setStatus('signedIn');
    setAsking(false);
    return value.accessToken;
  }, []);

  /** Like `renew`, for the dialog: the status already explains a refusal. */
  const openSession = useCallback(async () => {
    await renew().catch((error) => {
      if (!isForbidden(error)) throw error;
    });
  }, [renew]);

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
          openSession().catch(() => active && user.current === next && setStatus('unavailable'));
        });
      } catch {
        if (active) setStatus('unavailable');
      }
    })();
    return () => {
      active = false;
      unsubscribe();
    };
  }, [openSession, attempt]);

  const signIn = useCallback(async () => {
    // Signed in with Firebase, but Identity was down when the session was requested.
    if (status === 'unavailable' && user.current) await renew();
    else setAsking(true);
  }, [renew, status]);

  const signOut = useCallback(async () => {
    const auth = await loadAuth();
    await auth.signOut();
  }, []);

  const account = useMemo<AccountActions>(() => {
    const sendVerification = async (lang: Lang) => {
      if (!user.current) return;
      const auth = await loadAuth();
      const { sendEmailVerification } = await import('firebase/auth');
      auth.languageCode = lang;
      await sendEmailVerification(user.current, { url: location.origin });
    };
    const signInWith = async (run: (auth: Auth) => Promise<UserCredential>) => {
      const auth = await loadAuth();
      const before = auth.currentUser?.uid;
      const { user: next } = await run(auth);
      // Firebase stays silent when the same account signs in again, for example with Google after `googleOnly`.
      if (before !== next.uid) return;
      user.current = next;
      await openSession();
    };
    return {
      withGoogle: async () => {
        const { GoogleAuthProvider, signInWithPopup } = await import('firebase/auth');
        await signInWith((auth) => signInWithPopup(auth, new GoogleAuthProvider()));
      },
      withPassword: async (address, password) => {
        const { signInWithEmailAndPassword } = await import('firebase/auth');
        await signInWith((auth) => signInWithEmailAndPassword(auth, address, password));
      },
      register: async (name, address, password, lang) => {
        const auth = await loadAuth();
        const { createUserWithEmailAndPassword, updateProfile } = await import('firebase/auth');
        const { user: created } = await createUserWithEmailAndPassword(auth, address, password);
        // The name is only a greeting; it can be changed later.
        if (name) await updateProfile(created, { displayName: name }).catch(() => undefined);
        try {
          await sendVerification(lang);
          return true;
        } catch {
          return false;
        }
      },
      sendVerification,
      checkVerified: async () => {
        await user.current?.reload();
        if (!user.current?.emailVerified) return false;
        await openSession();
        return true;
      },
      resetPassword: async (address, lang) => {
        const auth = await loadAuth();
        const { sendPasswordResetEmail } = await import('firebase/auth');
        auth.languageCode = lang;
        await sendPasswordResetEmail(auth, address, { url: location.origin }).catch((error) => {
          // Never tell a stranger whether an address has an account.
          if (error?.code !== 'auth/user-not-found') throw error;
        });
      },
      retry: async () => {
        if (user.current) await openSession();
        else setAttempt((count) => count + 1);
      },
      close: () => setAsking(false),
    };
  }, [openSession]);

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

  const value = useMemo(() => ({ status, profile, email, signIn, asking, account, signOut, withToken }), [status, profile, email, signIn, asking, account, signOut, withToken]);
  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}
