'use client';

import { useEffect, useId, useRef, useState, type FormEvent } from 'react';
import type { Lang } from '../../app/catalog';
import { MIN_PASSWORD, useAuth } from '../../lib/auth';
import { authErrorText, bookingCopy } from '../../lib/i18n';
import Dialog from '../ui/Dialog';

type Form = 'signIn' | 'register' | 'reset';

const codeOf = (error: unknown) => (error && typeof error === 'object' && 'code' in error ? String(error.code) : undefined);

/** Opens over the current page, so a half-filled booking form is still there afterwards. */
export default function AuthDialog({ lang }: { lang: Lang }) {
  const { asking } = useAuth();
  return asking ? <AuthPanel lang={lang} /> : null;
}

function AuthPanel({ lang }: { lang: Lang }) {
  const copy = bookingCopy[lang];
  const t = copy.account;
  const id = useId();
  const { status, email: signedInEmail, account, signOut } = useAuth();
  const [form, setForm] = useState<Form>('signIn');
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [visible, setVisible] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const view = status === 'unverified' ? 'verify' : status === 'unavailable' ? 'offline' : form;

  const show = (next: Form) => {
    setForm(next);
    setPassword('');
    setError('');
    setNotice('');
  };

  const run = async (work: () => Promise<string | void>) => {
    setBusy(true);
    setError('');
    setNotice('');
    try {
      setNotice((await work()) ?? '');
    } catch (reason) {
      setError(authErrorText(codeOf(reason), copy));
    }
    setBusy(false);
  };

  const submit = (event: FormEvent) => {
    event.preventDefault();
    const address = email.trim();
    if (!/^\S+@\S+\.\S+$/.test(address)) return setError(authErrorText('auth/invalid-email', copy));
    if (form === 'reset') return void run(async () => { await account.resetPassword(address, lang); return t.resetSent; });
    if (form === 'register' && password.length < MIN_PASSWORD) return setError(authErrorText('auth/weak-password', copy));
    if (!password) return setError(t.passwordNeeded);
    return void run(async () => {
      if (form === 'signIn') return account.withPassword(address, password);
      if (!(await account.register(name.trim(), address, password, lang))) setError(t.notSent);
    });
  };
  const confirmVerified = () => run(async () => ((await account.checkVerified()) ? '' : t.notYet));
  const resend = () => run(async () => { await account.sendVerification(lang); return t.resent; });
  const changeEmail = () => {
    show('signIn');
    void signOut();
  };

  // The button that was pressed is gone after a change of step, so say where the customer is now.
  const title = useRef<HTMLHeadingElement>(null);
  const shown = useRef(view);
  useEffect(() => {
    if (shown.current !== view) title.current?.focus();
    shown.current = view;
  }, [view]);

  // Coming back from the mail app or the link's tab is the moment to look again.
  useEffect(() => {
    if (view !== 'verify') return;
    const check = () => void account.checkVerified().catch(() => undefined);
    window.addEventListener('focus', check);
    return () => window.removeEventListener('focus', check);
  }, [view, account]);

  const message = (
    <div aria-live="polite">
      {(error || status === 'googleOnly') && <p role="alert" className="mt-4 font-semibold text-alert">{error || t.googleOnly}</p>}
      {notice && <p className="mt-4 rounded-xl bg-lagoon px-4 py-3">{notice}</p>}
    </div>
  );
  const other = ({
    signIn: { question: t.noAccount, label: t.actions.register, form: 'register' },
    register: { question: t.hasAccount, label: t.signIn, form: 'signIn' },
    reset: { question: '', label: t.backToSignIn, form: 'signIn' },
  } satisfies Record<Form, { question: string; label: string; form: Form }>)[form];
  const link = 'min-h-11 font-semibold text-deep underline underline-offset-4';

  return (
    <Dialog labelledBy={`${id}-title`} closeLabel={copy.close} onClose={account.close}>
      <div className="mx-auto max-w-md px-5 pb-8 pt-6 sm:pt-8">
        <h2 ref={title} tabIndex={-1} id={`${id}-title`} className="heading pr-12 text-3xl outline-none">{t.titles[view]}</h2>

        {view === 'offline' && (
          <>
            <p className="mt-3">{copy.unreachable}</p>
            {message}
            <button type="button" className="btn btn-primary mt-5 w-full" disabled={busy} onClick={() => void run(account.retry)}>{copy.retry}</button>
          </>
        )}

        {view === 'verify' && (
          <>
            <p className="mt-3">{t.verifyBody} <strong className="break-all">{signedInEmail}</strong>.</p>
            <p className="mt-2 text-muted">{t.verifyHint}</p>
            {message}
            <button type="button" className="btn btn-primary mt-5 w-full" disabled={busy} onClick={() => void confirmVerified()}>{t.verified}</button>
            <div className="mt-2 flex flex-wrap justify-between gap-x-6">
              <button type="button" className={link} disabled={busy} onClick={() => void resend()}>{t.resend}</button>
              <button type="button" className={link} disabled={busy} onClick={changeEmail}>{t.otherAccount}</button>
            </div>
          </>
        )}

        {(view === 'signIn' || view === 'register' || view === 'reset') && (
          <>
            {view === 'reset' && <p className="mt-3">{t.resetBody}</p>}
            <form noValidate onSubmit={submit} onChange={() => setError('')} className="mt-5 space-y-4">
              {view === 'register' && (
                <div>
                  <label className="mb-1 block font-semibold" htmlFor={`${id}-name`}>{t.name}</label>
                  <input id={`${id}-name`} className="field" autoComplete="name" maxLength={80} value={name} onChange={(event) => setName(event.target.value)} />
                </div>
              )}
              <div>
                <label className="mb-1 block font-semibold" htmlFor={`${id}-email`}>{t.email}</label>
                <input id={`${id}-email`} type="email" inputMode="email" className="field" autoComplete="username" value={email} onChange={(event) => setEmail(event.target.value)} />
              </div>
              {view !== 'reset' && (
                <div>
                  <div className="mb-1 flex items-center justify-between">
                    <label className="font-semibold" htmlFor={`${id}-password`}>{t.password}</label>
                    <button type="button" aria-pressed={visible} className="-my-2 min-h-11 px-1 text-sm font-semibold text-deep underline underline-offset-4" onClick={() => setVisible(!visible)}>{visible ? t.hidePassword : t.showPassword}</button>
                  </div>
                  <input
                    id={`${id}-password`} type={visible ? 'text' : 'password'} className="field" autoCapitalize="none" spellCheck={false}
                    autoComplete={view === 'register' ? 'new-password' : 'current-password'} aria-describedby={view === 'register' ? `${id}-rule` : undefined}
                    value={password} onChange={(event) => setPassword(event.target.value)}
                  />
                  {view === 'register' && <p id={`${id}-rule`} className="mt-1 text-sm text-muted">{t.passwordRule}</p>}
                </div>
              )}
              {message}
              <button type="submit" className="btn btn-primary w-full" disabled={busy || status === 'loading'}>{busy ? copy.loading : t.actions[view]}</button>
            </form>

            {view === 'signIn' && <button type="button" className={`${link} mt-1`} onClick={() => show('reset')}>{t.forgot}</button>}
            {view !== 'reset' && (
              <button type="button" className="btn btn-quiet mt-3 w-full" disabled={busy} onClick={() => void run(account.withGoogle)}>{t.google}</button>
            )}
            <p className="mt-4 flex flex-wrap items-center gap-x-2">
              {other.question}
              <button type="button" className={link} onClick={() => show(other.form)}>{other.label}</button>
            </p>
          </>
        )}
      </div>
    </Dialog>
  );
}
