import type { ComponentProps } from 'react';
import { Basket, Bed, Boat, CalendarDots, ForkKnife, Leaf, MagnifyingGlass, MapTrifold, Minus, Motorcycle, Plus, Ticket } from '@phosphor-icons/react';
import type { ServiceCategory } from '../../app/catalog';
import type { ListingCategory } from '../../lib/api';

const MAP = {
  boat: Boat,
  scooter: Motorcycle,
  bed: Bed,
  leaf: Leaf,
  basket: Basket,
  food: ForkKnife,
  map: MapTrifold,
  search: MagnifyingGlass,
  calendar: CalendarDots,
  ticket: Ticket,
  minus: Minus,
  plus: Plus,
};

export type IconName = keyof typeof MAP;

export const CATEGORY_ICON: Record<ListingCategory, IconName> = { TOUR: 'boat', TRANSPORT: 'scooter', STAY: 'bed', SPA: 'leaf', LAUNDRY: 'basket' };

export const SERVICE_ICON: Record<ServiceCategory, IconName> = { tour: 'boat', transport: 'scooter', stay: 'bed', wellness: 'leaf', laundry: 'basket', restaurant: 'food' };

export default function Icon({ name, ...props }: { name: IconName } & ComponentProps<typeof Boat>) {
  const Component = MAP[name];
  return <Component {...props} />;
}
