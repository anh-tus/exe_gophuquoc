'use client';

import { useEffect } from 'react';
import { startErrorReports } from '../../lib/errors';

export default function ErrorReports() {
  useEffect(() => startErrorReports(process.env.NEXT_PUBLIC_SENTRY_DSN), []);
  return null;
}
