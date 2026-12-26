'use client';

import { useEffect, useState } from 'react';
import { reportError } from '../lib/errors';
import { siteCopy } from '../lib/i18n';
import type { Lang } from './catalog';

/** Shown instead of a blank page when drawing it failed. */
export default function ErrorPage({ error, reset }: { error: Error; reset: () => void }) {
  const [lang, setLang] = useState<Lang>('vi');
  useEffect(() => {
    if (document.documentElement.lang === 'en') setLang('en');
    reportError(error);
  }, [error]);
  const t = siteCopy[lang].crash;
  return (
    <main className="mx-auto grid min-h-dvh max-w-xl content-center px-4">
      <h1 className="heading text-4xl">{t.title}</h1>
      <p className="mt-3 text-lg">{t.body}</p>
      <div className="mt-6 flex flex-wrap gap-3">
        <button type="button" className="btn btn-primary" onClick={reset}>{t.retry}</button>
        {/* A full load on purpose: the state that broke the page is dropped. */}
        <button type="button" className="btn btn-quiet" onClick={() => location.assign('/')}>{t.home}</button>
      </div>
    </main>
  );
}
