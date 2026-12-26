/** The same file in all three services, which are deployed apart. Change them together. */
import { Catch, HttpException, HttpStatus, Logger, ServiceUnavailableException, type ArgumentsHost, type ExceptionFilter, type INestApplication } from '@nestjs/common';
import { init, captureException, type ErrorEvent } from '@sentry/node';
import { randomUUID } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';

type Database = { $queryRaw(query: TemplateStringsArray): PromiseLike<unknown> };

/** Stops at startup rather than failing on the first customer. Only names are printed. */
export function requireEnv(names: string[]): void {
  // Outside production these two default to the local addresses.
  const needed = process.env.NODE_ENV === 'production' ? [...names, 'PUBLIC_WEB_ORIGIN', 'OPERATIONS_PORTAL_ORIGIN'] : names;
  const missing = needed.filter((name) => !process.env[name]?.trim());
  if (!missing.length) return;
  console.error(`Cannot start. Missing environment variables: ${missing.join(', ')}`);
  process.exit(1);
}

/** Only what helps to find the fault: no message, request, user or server name. Prisma puts rows in its messages. */
const scrub = ({ event_id, timestamp, platform, level, environment, tags, exception }: ErrorEvent): ErrorEvent => ({
  type: undefined, event_id, timestamp, platform, level, environment, tags,
  exception: { values: exception?.values?.map(({ type, stacktrace }) => ({ type, stacktrace })) },
});

/** Does nothing until SENTRY_DSN is set. See Docs/ADR-005-pilot-measurement.md. */
function startErrorReports(): void {
  const dsn = process.env.SENTRY_DSN?.trim();
  if (!dsn) return;
  const { name } = JSON.parse(readFileSync(join(__dirname, '../package.json'), 'utf8')) as { name: string };
  // The default integrations collect requests, console output and hosts, so none of them are used.
  init({ dsn, environment: process.env.NODE_ENV || 'development', defaultIntegrations: false, beforeSend: scrub, initialScope: { tags: { service: name } } });
}

export function reportError(error: unknown, tags: Record<string, string> = {}): void {
  captureException(error, { tags });
}

/** Every error leaves as the contract's ErrorResponse. */
@Catch()
export class ErrorFilter implements ExceptionFilter {
  private readonly logger = new Logger(ErrorFilter.name);

  catch(error: unknown, host: ArgumentsHost) {
    const correlationId = randomUUID();
    const detail = (error ?? {}) as { status?: unknown; code?: unknown };
    let status: number = HttpStatus.INTERNAL_SERVER_ERROR;
    let message = 'Something went wrong';
    if (error instanceof HttpException) {
      status = error.getStatus();
      message = error.message;
    } else if (typeof detail.status === 'number' && detail.status >= 400 && detail.status < 500) {
      // The body parser throws its own errors, such as 413 for a body that is too large.
      status = detail.status;
      message = 'The request could not be read';
    } else {
      // Never the message: Prisma puts the row, and so personal data, in it.
      const frames = error instanceof Error ? error.stack?.split('\n').filter((line) => /^\s+at /.test(line)).slice(0, 8).join('\n') : undefined;
      this.logger.error(`${correlationId} ${error instanceof Error ? error.name : typeof error} ${typeof detail.code === 'string' ? detail.code : ''}`, frames);
      reportError(error, { correlationId });
    }
    host.switchToHttp().getResponse().status(status).json({ code: HttpStatus[status] ?? 'ERROR', message, correlationId });
  }
}

export function configure(app: INestApplication): void {
  startErrorReports();
  app.setGlobalPrefix('v1');
  app.useGlobalFilters(new ErrorFilter());
}

/** Answers within the 3 seconds a health probe waits. */
export async function checkDatabase(db: Database): Promise<void> {
  let timer: NodeJS.Timeout | undefined;
  const timeout = new Promise((_, reject) => {
    timer = setTimeout(() => reject(new Error('timeout')), 2000);
  });
  try {
    await Promise.race([db.$queryRaw`SELECT 1`, timeout]);
  } catch {
    throw new ServiceUnavailableException('Database unavailable');
  } finally {
    clearTimeout(timer);
  }
}
