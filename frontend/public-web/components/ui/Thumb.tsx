import Image from 'next/image';
import Icon, { type IconName } from './Icon';

/** Shared by demo records that have no photo of their own. */
const GENERIC = '/island-hero.png';
export const hasOwnPhoto = (src: string | null): src is string => Boolean(src) && src !== GENERIC;

/** A service photo, or its category icon when the only picture is the generic beach. */
export default function Thumb({ src, icon, sizes, className }: { src: string | null; icon: IconName; sizes: string; className: string }) {
  return (
    <span className={`relative grid shrink-0 place-items-center overflow-hidden bg-lagoon ${className}`}>
      {hasOwnPhoto(src)
        ? <Image src={src} alt="" fill sizes={sizes} unoptimized={!src.startsWith('/')} className="object-cover" />
        : <Icon name={icon} size={36} aria-hidden="true" className="text-deep" />}
    </span>
  );
}
