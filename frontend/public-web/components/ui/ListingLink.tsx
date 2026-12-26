import type { MouseEvent, ReactNode } from 'react';
import type { Lang } from '../../app/catalog';
import { placeHref, type View } from '../../lib/location';

type Props = { id: string; lang: Lang; view: View; onOpen: (id: string) => void; className?: string; children: ReactNode };

/** A real link, so a service can open in a new tab; a plain click stays in the app and keeps the list. */
export default function ListingLink({ id, lang, view, onOpen, className, children }: Props) {
  const open = (event: MouseEvent) => {
    if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    event.preventDefault();
    onOpen(id);
  };
  return <a href={placeHref({ view, lang, listingId: id })} onClick={open} className={className}>{children}</a>;
}
