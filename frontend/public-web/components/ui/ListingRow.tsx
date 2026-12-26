import type { Lang } from '../../app/catalog';
import { hasPriceRange, lowestPrice, type Listing } from '../../lib/api';
import { formatVnd } from '../../lib/format';
import { bookingCopy } from '../../lib/i18n';
import type { View } from '../../lib/location';
import { CATEGORY_ICON } from './Icon';
import ListingLink from './ListingLink';
import Thumb from './Thumb';

type Props = { item: Listing; lang: Lang; view: View; showArea?: boolean; onOpen: (id: string) => void };

/** One service in a compact list: photo, name, area and starting price. */
export default function ListingRow({ item, lang, view, showArea = true, onOpen }: Props) {
  return (
    <ListingLink id={item.id} lang={lang} view={view} onOpen={onOpen} className="group -mx-2 flex w-[calc(100%+1rem)] items-center gap-4 rounded-xl p-2 text-left hover:bg-mist">
      <Thumb src={item.imageUrl} icon={CATEGORY_ICON[item.category]} sizes="80px" className="h-16 w-20 rounded-lg" />
      <span className="min-w-0 flex-1">
        <span className="line-clamp-2 font-semibold leading-snug group-hover:text-deep">{lang === 'vi' ? item.titleVi : item.titleEn}</span>
        {showArea && <span className="block text-sm text-muted">{item.area}</span>}
      </span>
      <span className="shrink-0 text-right">
        {hasPriceRange(item) && <span className="block text-sm text-muted">{bookingCopy[lang].from}</span>}
        <strong className="block tabular-nums">{formatVnd(lowestPrice(item))}</strong>
        <span className="text-sm text-muted">{bookingCopy[lang].units[item.category]}</span>
      </span>
    </ListingLink>
  );
}
