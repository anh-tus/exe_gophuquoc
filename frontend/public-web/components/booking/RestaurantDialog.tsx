import Image from 'next/image';
import { detailFor, priceUnitLabel, type Lang, type Service } from '../../app/catalog';
import { formatVnd } from '../../lib/format';
import { bookingCopy, siteCopy } from '../../lib/i18n';
import Dialog from '../ui/Dialog';
import ServiceDetailPanel from './ServiceDetailPanel';

/** Restaurants are ideas only; Supply does not sell them in the MVP. */
export default function RestaurantDialog({ service, lang, onClose }: { service: Service; lang: Lang; onClose: () => void }) {
  const t = bookingCopy[lang];
  const detail = detailFor(service.id);
  return (
    <Dialog labelledBy="restaurant-title" closeLabel={t.close} onClose={onClose}>
      <div className="relative h-52 bg-lagoon">
        <Image src={service.image} alt="" fill sizes="576px" className="object-cover" />
      </div>
      <div className="p-5 sm:p-7">
        <h2 id="restaurant-title" className="heading text-3xl">{lang === 'vi' ? service.vi : service.en}</h2>
        <p className="mt-1 text-muted">{service.area}, {formatVnd(service.price)} {priceUnitLabel(service.priceUnit, lang)}</p>
        <p className="mt-4">{lang === 'vi' ? service.descriptionVi : service.descriptionEn}</p>
        {detail && <ServiceDetailPanel detail={detail} category={service.category} lang={lang} />}
        <p className="mt-5 rounded-xl bg-sand px-4 py-3 text-sm">{siteCopy[lang].home.foodBody}</p>
        <a
          className="btn btn-primary mt-5 w-full"
          target="_blank"
          rel="noopener noreferrer"
          href={`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(`${service.vi} Phú Quốc`)}`}
        >
          {t.catalog.directions}
        </a>
      </div>
    </Dialog>
  );
}
