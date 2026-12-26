import type { Lang } from '../app/catalog';

export type View = 'home' | 'services' | 'itinerary' | 'requests';
/** `listingId` opens a service's own page on top of the view it was opened from. */
export type Place = { view: View; lang: Lang; listingId: string | null };

const VIEWS: View[] = ['home', 'services', 'itinerary', 'requests'];

/** The value of the server's ASSISTANT_ENABLED. Off by default: the assistant works from a sample catalog. */
export const assistantEnabled = (value: string | undefined) => value === 'true';

export function readPlace(params: URLSearchParams, assistant: boolean): Place {
  const view = params.get('view') as View;
  const listingId = params.get('listing');
  return {
    view: VIEWS.includes(view) && (assistant || view !== 'itinerary') ? view : listingId ? 'services' : 'home',
    lang: params.get('lang') === 'en' ? 'en' : 'vi',
    listingId: listingId && listingId.length <= 120 ? listingId : null,
  };
}

/** Keeps unrelated parameters, such as campaign tags, when `current` is given. */
export function placeHref({ view, lang, listingId }: Place, current = ''): string {
  const params = new URLSearchParams(current);
  params.set('view', view);
  params.set('lang', lang);
  if (listingId) params.set('listing', listingId);
  else params.delete('listing');
  return `/?${params}`;
}
