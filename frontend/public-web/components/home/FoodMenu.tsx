'use client';

import { useState } from 'react';
import Image from 'next/image';
import { detailFor, priceUnitLabel, services, type Lang, type Service } from '../../app/catalog';
import { formatVnd } from '../../lib/format';
import { siteCopy } from '../../lib/i18n';
import Thumb from '../ui/Thumb';

const hasPhoto = (service: Service) => service.image.startsWith('/services/');
/** Places with their own photo come first. */
const places = services.filter((service) => service.category === 'restaurant').sort((a, b) => Number(hasPhoto(b)) - Number(hasPhoto(a)));
const pictured = places.filter(hasPhoto);

/** Laid out like a menu: dishes and prices to read, beside one photo that follows the pointer. */
export default function FoodMenu({ lang, onOpen }: { lang: Lang; onOpen: (service: Service) => void }) {
  const t = siteCopy[lang].home;
  const [shownId, setShownId] = useState(pictured[0]?.id);
  const name = (service: Service) => (lang === 'vi' ? service.vi : service.en);
  // A place without a photo leaves the last one up; its caption still names the right place.
  const show = (service: Service) => hasPhoto(service) && setShownId(service.id);
  const shown = pictured.find((service) => service.id === shownId);

  return (
    <section aria-labelledby="food-title" className="mx-auto max-w-7xl px-4 py-14 sm:px-6">
      <div className="grid gap-x-12 gap-y-6 lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)]">
        <div className="relative hidden overflow-hidden rounded-2xl bg-lagoon lg:block" aria-hidden="true">
          {pictured.map((service) => (
            <Image key={service.id} src={service.image} alt="" fill sizes="(min-width: 1024px) 520px, 1px" className={`object-cover transition-opacity duration-300 ${service.id === shownId ? '' : 'opacity-0'}`} />
          ))}
          {shown && <p className="absolute bottom-4 left-4 rounded-lg bg-white px-3 py-1.5 font-semibold">{name(shown)}</p>}
        </div>

        <div>
          <h2 id="food-title" className="heading text-4xl sm:text-5xl">{t.food}</h2>
          <p className="mt-3 text-muted">{t.foodBody}</p>
          <ul className="mt-5 divide-y divide-line border-y-2 border-ink">
            {places.map((service) => {
              const detail = detailFor(service.id);
              const dishes = (lang === 'vi' ? detail?.listVi : detail?.listEn)?.slice(0, 3)
                .map((dish, index) => (index ? dish.charAt(0).toLowerCase() + dish.slice(1) : dish)).join(', ');
              return (
                <li key={service.id}>
                  <button type="button" onClick={() => onOpen(service)} onMouseEnter={() => show(service)} onFocus={() => show(service)} className="group flex w-full items-center gap-4 py-3.5 text-left">
                    <Thumb src={service.image} icon="food" sizes="80px" className="h-24 w-24 self-start rounded-lg lg:hidden" />
                    <span className="flex min-w-0 flex-1 flex-col gap-1 sm:flex-row sm:items-center sm:gap-4">
                      <span className="min-w-0 flex-1">
                        <span className="block text-lg font-bold leading-snug group-hover:text-deep">{name(service)}</span>
                        {dishes && <span className="mt-0.5 block leading-snug">{dishes}</span>}
                        <span className="mt-0.5 block text-sm text-muted">{service.area}</span>
                      </span>
                      <span className="shrink-0 sm:text-right">
                        <strong className="tabular-nums sm:block">{formatVnd(service.price)}</strong>
                        {' '}<span className="text-sm text-muted">{priceUnitLabel(service.priceUnit, lang)}</span>
                      </span>
                    </span>
                  </button>
                </li>
              );
            })}
          </ul>
        </div>
      </div>
    </section>
  );
}
