'use client';

import { useEffect, useRef, type ReactNode } from 'react';

type Props = { labelledBy: string; closeLabel: string; onClose: () => void; children: ReactNode };

/** Native modal: a bottom sheet on phones, a centred panel from `sm` up. */
export default function Dialog({ labelledBy, closeLabel, onClose, children }: Props) {
  const dialog = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    if (!dialog.current?.open) dialog.current?.showModal();
    document.documentElement.style.overflow = 'hidden';
    return () => {
      document.documentElement.style.overflow = '';
    };
  }, []);
  const close = () => dialog.current?.close();
  return (
    <dialog
      ref={dialog}
      onClose={onClose}
      onMouseDown={(event) => event.target === event.currentTarget && close()}
      aria-labelledby={labelledBy}
      className="mx-auto mb-0 mt-auto max-h-[92dvh] w-full max-w-none rounded-t-2xl bg-white p-0 text-ink backdrop:bg-ink/60 sm:my-auto sm:max-w-xl sm:rounded-2xl"
    >
      <div className="sticky top-0 z-10 h-0 text-right">
        <button type="button" onClick={close} aria-label={closeLabel} className="mr-3 mt-3 inline-grid h-11 w-11 place-items-center rounded-full bg-white text-lg font-bold ring-1 ring-line">✕</button>
      </div>
      {children}
    </dialog>
  );
}
