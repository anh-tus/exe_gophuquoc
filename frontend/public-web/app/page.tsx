import type { Metadata } from 'next';
import { cache } from 'react';
import { fetchListing } from '../lib/api';
import { assistantEnabled, readPlace } from '../lib/location';
import Site from './site';

type Props = { searchParams: Promise<Record<string, string | string[] | undefined>> };

// Read per request, so the switch needs a restart but not a new build.
const assistant = () => assistantEnabled(process.env.ASSISTANT_ENABLED);

async function placeFrom(searchParams: Props['searchParams']) {
  const entries = Object.entries(await searchParams).map(([key, value]) => [key, Array.isArray(value) ? value[0] : value]);
  return readPlace(new URLSearchParams(entries.filter((entry): entry is [string, string] => Boolean(entry[1]))), assistant());
}

const listingForPreview = cache((id: string) => fetchListing(id, AbortSignal.timeout(2000)).catch(() => null));

/** A shared link to a service shows that service's name, text and photo. */
export async function generateMetadata({ searchParams }: Props): Promise<Metadata> {
  const { lang, listingId } = await placeFrom(searchParams);
  const listing = listingId ? await listingForPreview(listingId) : null;
  if (!listing) return {};
  const title = lang === 'vi' ? listing.titleVi : listing.titleEn;
  const description = lang === 'vi' ? listing.descriptionVi : listing.descriptionEn;
  return {
    title,
    description,
    openGraph: { type: 'website', siteName: 'GOPU', title, description, images: [listing.imageUrl ?? '/brand/gopu-share.png'] },
    // Sample services must not turn up in search results as if they were for sale.
    robots: listing.partnerRef === 'DEMO' ? { index: false, follow: true } : undefined,
  };
}

export default async function Page({ searchParams }: Props) {
  return <Site initial={await placeFrom(searchParams)} assistant={assistant()} />;
}
