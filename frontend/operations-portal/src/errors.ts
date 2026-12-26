/** Error reports for the browser. Off until VITE_SENTRY_DSN is set. The website has the same file, with the tests. */
import type { ErrorEvent } from '@sentry/browser';

const EMAIL = /[^\s@"'<>]+@[^\s@"'<>]+\.[a-z]{2,}/gi;
const PHONE = /\+?\d[\d .-]{7,}\d/g;

/** Keeps where the fault is and drops who hit it: no account, form, page query, cookies or history of clicks. */
export function scrub({ event_id, timestamp, platform, level, environment, exception, request }: Partial<ErrorEvent>): Partial<ErrorEvent> {
  const event: Partial<ErrorEvent> = {
    event_id, timestamp, platform, level, environment,
    exception: exception && {
      values: exception.values?.map(({ type, value, stacktrace }) => ({
        type, stacktrace, value: value?.replace(EMAIL, '[email]').replace(PHONE, '[số]').slice(0, 300),
      })),
    },
    request: request?.url ? { url: request.url.split(/[?#]/)[0] } : undefined,
  };
  return Object.fromEntries(Object.entries(event).filter(([, value]) => value !== undefined));
}

type Reporter = typeof import('@sentry/browser');
let reporter: Promise<Reporter> | undefined;

/** Loaded separately, so visitors download nothing extra while reports are off. */
export function startErrorReports(dsn: string | undefined): void {
  if (!dsn || reporter) return;
  reporter = import('@sentry/browser').then((sentry) => {
    sentry.init({
      dsn,
      environment: import.meta.env.MODE,
      defaultIntegrations: false,
      // Otherwise Sentry stores the address each report came from.
      dataCollection: { userInfo: false },
      integrations: [sentry.globalHandlersIntegration(), sentry.dedupeIntegration(), sentry.eventFiltersIntegration({ denyUrls: [/^(chrome|moz|safari-web)-extension:/] })],
      beforeSend: (event) => ({ ...scrub(event), type: undefined }),
    });
    return sentry;
  });
  // An ad blocker may refuse the download; the site works without it.
  reporter.catch(() => undefined);
}

export function reportError(error: unknown): void {
  reporter?.then((sentry) => sentry.captureException(error)).catch(() => undefined);
}
