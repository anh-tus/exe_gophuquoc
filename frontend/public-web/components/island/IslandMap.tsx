import type { Lang } from '../../app/catalog';
import { AREAS, HILL_PATHS, ISLAND_PATH, ISLETS, MAP, project } from '../../lib/island';
import { siteCopy } from '../../lib/i18n';

type Props = {
  lang: Lang;
  selected: string;
  /** Passing the selected area again clears it. */
  onSelect: (area: string) => void;
  counts?: Record<string, number>;
  className?: string;
  /** Plays the opening once: water spreads, then the places appear. */
  intro?: boolean;
};

const ZOOM = 1.05;
const percent = (value: number, total: number) => `${(value / total) * 100}%`;

/** The island as a control: each place on it is a toggle that filters services. */
export default function IslandMap({ lang, selected, onSelect, counts, className = '', intro = false }: Props) {
  const t = siteCopy[lang].map;
  const places = AREAS.map((area) => {
    const [x, y] = project(area.lat, area.lon);
    return { ...area, x, y, labelX: x + (area.side === 'left' ? -area.reach : area.reach), labelY: y + area.nudge };
  });
  const focus = places.find((place) => place.name === selected);
  // Zooms around the chosen place. Written as a translate so moving between places glides.
  const zoom = focus && `translate(${percent(focus.x * (1 - ZOOM), MAP.width)}, ${percent(focus.y * (1 - ZOOM), MAP.height)}) scale(${ZOOM})`;
  const pop = (index: number) => (intro ? { animationDelay: `${450 + index * 90}ms` } : undefined);
  return (
    <div className={`relative ${className}`} style={{ aspectRatio: `${MAP.width} / ${MAP.height}` }} role="group" aria-label={t.label}>
      <div className="absolute inset-0 origin-top-left transition-transform duration-500 ease-out" style={{ transform: zoom }}>
        <svg viewBox={`0 0 ${MAP.width} ${MAP.height}`} className="absolute inset-0 h-full w-full overflow-visible" aria-hidden="true">
          {/* Shallow water, drawn like the depth bands of a sea chart. */}
          {[[92, '#c3e9ec'], [56, '#d8f2f1'], [26, '#edfaf6']].map(([width, color], index) => (
            <g key={color} fill={color as string} stroke={color as string} strokeWidth={width} strokeLinejoin="round" className={intro ? 'water-in' : undefined} style={intro ? { animationDelay: `${(2 - index) * 130}ms` } : undefined}>
              <path d={ISLAND_PATH} />
              {ISLETS.map((islet) => <ellipse key={islet.cy} {...islet} />)}
            </g>
          ))}
          <g fill="#7cc576" stroke="#ffe3a3" strokeWidth="7" paintOrder="stroke" strokeLinejoin="round">
            <path d={ISLAND_PATH} />
            {ISLETS.map((islet) => <ellipse key={islet.cy} {...islet} strokeWidth="4" />)}
          </g>
          <g fill="#57a75d">{HILL_PATHS.map((path) => <path key={path} d={path} />)}</g>
          {places.map((place, index) => (
            <g key={place.name} className={intro ? 'place-in' : undefined} style={pop(index)}>
              {selected === place.name && <circle cx={place.x} cy={place.y} r="9" fill="none" stroke="#0a2a43" strokeWidth="2" className="ripple" />}
              <line x1={place.x} y1={place.y} x2={place.labelX} y2={place.labelY} stroke="#0a2a43" strokeWidth="1.5" />
              <circle cx={place.x} cy={place.y} r={selected === place.name ? 9 : 6} fill={selected === place.name ? '#ffb21a' : '#fff'} stroke="#0a2a43" strokeWidth="2.5" className="transition-all" />
            </g>
          ))}
        </svg>
        {places.map((place, index) => {
          const active = selected === place.name;
          const count = counts?.[place.name];
          return (
            <button
              key={place.name}
              type="button"
              aria-pressed={active}
              aria-label={count === undefined ? place.name : t.area(place.name, count)}
              onClick={() => onSelect(active ? '' : place.name)}
              style={{ left: percent(place.labelX, MAP.width), top: percent(place.labelY, MAP.height), ...pop(index) }}
              className={`${intro ? 'place-in' : ''} absolute flex min-h-10 -translate-y-1/2 items-center gap-2 whitespace-nowrap rounded-full border-2 border-ink px-3.5 text-sm font-bold transition-colors ${place.side === 'left' ? '-translate-x-full' : ''} ${active ? 'bg-sun text-ink' : 'bg-white text-ink hover:bg-sand'}`}
            >
              {place.name}
              {count !== undefined && <span className={`tabular-nums ${active ? 'text-ink' : 'text-deep'}`}>{count}</span>}
            </button>
          );
        })}
      </div>
    </div>
  );
}
