import type { Lang } from '../../app/catalog';
import { bookingCopy } from '../../lib/i18n';
import { HILL_PATHS, ISLAND_PATH, ISLETS, MAP, project } from '../../lib/island';

/** Where one service is on the island. A picture only; Google Maps handles directions. */
export default function LocationMap({ lang, area, latitude, longitude }: { lang: Lang; area: string; latitude: number; longitude: number }) {
  const [x, y] = project(latitude, longitude);
  return (
    <svg viewBox={`-40 0 ${MAP.width + 80} ${MAP.height}`} role="img" aria-label={bookingCopy[lang].detail.mapLabel(area)} className="h-full w-full">
      <g fill="#d8f2f1" stroke="#d8f2f1" strokeWidth="40" strokeLinejoin="round">
        <path d={ISLAND_PATH} />
        {ISLETS.map((islet) => <ellipse key={islet.cy} {...islet} />)}
      </g>
      <g fill="#7cc576" stroke="#ffe3a3" strokeWidth="7" paintOrder="stroke" strokeLinejoin="round">
        <path d={ISLAND_PATH} />
        {ISLETS.map((islet) => <ellipse key={islet.cy} {...islet} strokeWidth="4" />)}
      </g>
      <g fill="#57a75d">{HILL_PATHS.map((path) => <path key={path} d={path} />)}</g>
      <path d={`M${x} ${y}c-8-14-24-24-24-42a24 24 0 0 1 48 0c0 18-16 28-24 42Z`} fill="#ffb21a" stroke="#0a2a43" strokeWidth="4" strokeLinejoin="round" />
      <circle cx={x} cy={y - 42} r="8" fill="#0a2a43" />
    </svg>
  );
}
