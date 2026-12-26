'use client';

import { createContext, useCallback, useContext, useState, type ReactNode } from 'react';

type Toast = { id: string; message: string };

const ToastContext = createContext<(message: string) => void>(() => {});

/** Access the toast queue from any client component. */
export function useToast() {
  return useContext(ToastContext);
}

/** Short confirmations, announced politely and clear of the phone navigation bar. */
export default function ToastProvider({ children }: { children: ReactNode }) {
  const [toasts, setToasts] = useState<Toast[]>([]);
  const dismiss = useCallback((id: string) => setToasts((previous) => previous.filter((toast) => toast.id !== id)), []);
  const show = useCallback((message: string) => {
    const id = crypto.randomUUID();
    setToasts((previous) => [...previous.slice(-2), { id, message }]);
    window.setTimeout(() => dismiss(id), 5000);
  }, [dismiss]);

  return (
    <ToastContext.Provider value={show}>
      {children}
      <div role="status" aria-live="polite" className="pointer-events-none fixed inset-x-0 bottom-[calc(5rem+env(safe-area-inset-bottom))] z-50 flex flex-col items-center gap-2 px-4 md:bottom-6">
        {toasts.map((toast) => (
          <div key={toast.id} className="pointer-events-auto flex w-full max-w-md items-center gap-3 rounded-xl bg-ink py-2 pl-4 pr-2 text-white">
            <p className="flex-1 font-semibold">{toast.message}</p>
            <button type="button" onClick={() => dismiss(toast.id)} className="h-11 w-11 rounded-lg hover:bg-white/15 focus-visible:outline-sun">
              <span aria-hidden="true">✕</span>
              <span className="sr-only">Đóng / Close</span>
            </button>
          </div>
        ))}
      </div>
    </ToastContext.Provider>
  );
}
