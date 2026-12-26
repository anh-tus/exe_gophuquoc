'use client';

import { useEffect, useState } from 'react';
import type { Lang } from '../../app/catalog';
import { siteCopy } from '../../lib/i18n';

type Report = { temp: number; wind: number; wave: number; time: string };
const FORECAST = 'https://api.open-meteo.com/v1/forecast?latitude=10.22&longitude=103.96&current=temperature_2m,wind_speed_10m&timezone=Asia%2FBangkok';
const MARINE = 'https://marine-api.open-meteo.com/v1/marine?latitude=10.03&longitude=104.02&current=wave_height&timezone=Asia%2FBangkok';

async function json(url: string, signal: AbortSignal) {
  const response = await fetch(url, { signal });
  if (!response.ok) throw new Error('forecast unavailable');
  return response.json();
}

/** Numbers only: GOPU has no basis to call the sea safe or unsafe. */
export default function SeaReport({ lang }: { lang: Lang }) {
  const t = siteCopy[lang].home;
  const [report, setReport] = useState<Report | 'error' | null>(null);

  useEffect(() => {
    const controller = new AbortController();
    Promise.all([json(FORECAST, controller.signal), json(MARINE, controller.signal)])
      .then(([air, sea]) => {
        const next = { temp: air.current?.temperature_2m, wind: air.current?.wind_speed_10m, wave: sea.current?.wave_height, time: String(air.current?.time ?? '').slice(11, 16) };
        setReport([next.temp, next.wind, next.wave].every(Number.isFinite) ? next : 'error');
      })
      .catch(() => !controller.signal.aborted && setReport('error'));
    return () => controller.abort();
  }, []);

  if (!report || report === 'error') return <p role="status" className="mt-6 min-h-13">{report ? t.seaError : t.seaLoading}</p>;
  const number = (value: number, digits = 0) => value.toLocaleString(lang === 'vi' ? 'vi-VN' : 'en-GB', { maximumFractionDigits: digits });
  return (
    <div role="status" className="mt-6 min-h-13">
      <p>
        {t.sea}: {t.wave} <strong>{number(report.wave, 1)} m</strong>, {t.wind} <strong>{number(report.wind)} km/h</strong>, {t.air} <strong>{number(report.temp)}°C</strong>
      </p>
      <p className="text-sm">{t.seaSource(report.time)}</p>
    </div>
  );
}
