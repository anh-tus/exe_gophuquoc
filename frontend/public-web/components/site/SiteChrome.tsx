import Image from 'next/image';
import type { Lang } from '../../app/catalog';
import { useAuth } from '../../lib/auth';
import { bookingCopy, siteCopy } from '../../lib/i18n';
import Icon, { type IconName } from '../ui/Icon';
import { useToast } from '../ui/Toast';

export type View = 'home' | 'services' | 'itinerary' | 'requests';
type Props = { lang: Lang; view: View; onNavigate: (view: View) => void; onLang: (lang: Lang) => void };

const TABS: Array<{ view: View; icon: IconName }> = [
  { view: 'home', icon: 'map' },
  { view: 'services', icon: 'search' },
  { view: 'itinerary', icon: 'calendar' },
  { view: 'requests', icon: 'ticket' },
];

/** The supplied logo has wide white margins; this frame shows only the mark. */
function LogoMark() {
  return (
    <span className="relative block h-11 w-[3.3rem] overflow-hidden rounded-xl bg-white">
      <Image src="/brand/gopu-logo.png" alt="" width={192} height={192} priority className="absolute left-[-48%] top-[-30%] h-auto w-[182%] max-w-none" />
    </span>
  );
}

export function SiteHeader({ lang, view, onNavigate, onLang }: Props) {
  const t = siteCopy[lang].nav;
  const account = bookingCopy[lang].account;
  const toast = useToast();
  const { status, profile, signIn, signOut } = useAuth();
  const signedIn = status === 'signedIn';
  const toggleAccount = () => {
    if (status === 'unconfigured') {
      toast(account.unconfigured);
      return;
    }
    (signedIn ? signOut() : signIn()).catch(() => toast(account.failed));
  };

  return (
    <header className={view === 'home' ? 'bg-sea' : 'border-b border-line bg-white'}>
      <a href="#main" className="sr-only focus:not-sr-only focus:absolute focus:z-50 focus:bg-white focus:p-3">{t.skip}</a>
      <div className="mx-auto flex max-w-7xl items-center gap-3 px-4 py-3 sm:px-6">
        <button type="button" onClick={() => onNavigate('home')} aria-label="GOPU" className="flex items-center gap-2.5 rounded-xl">
          <LogoMark />
          <span className="heading text-2xl">GOPU</span>
        </button>
        <nav aria-label={t.main} className="ml-6 hidden gap-1 md:flex">
          {TABS.map((tab) => (
            <button
              key={tab.view}
              type="button"
              aria-current={view === tab.view ? 'page' : undefined}
              onClick={() => onNavigate(tab.view)}
              className={`min-h-11 rounded-xl px-4 font-semibold ${view === tab.view ? 'bg-ink text-white' : 'hover:bg-lagoon'}`}
            >
              {t[tab.view]}
            </button>
          ))}
        </nav>
        <div className="ml-auto flex items-center gap-2">
          <button
            type="button"
            onClick={() => onLang(lang === 'vi' ? 'en' : 'vi')}
            aria-label={`${t.language}: ${lang === 'vi' ? 'English' : 'Tiếng Việt'}`}
            className="min-h-11 rounded-xl px-3 font-semibold hover:bg-lagoon"
          >
            {lang === 'vi' ? 'English' : 'Tiếng Việt'}
          </button>
          <button type="button" onClick={toggleAccount} disabled={status === 'loading'} title={profile?.displayName ?? undefined} className={`btn whitespace-nowrap px-4 ${signedIn ? 'btn-quiet' : 'btn-primary'}`}>
            {signedIn ? account.signOut : account.signIn}
          </button>
        </div>
      </div>
    </header>
  );
}

/** Phones are held one-handed on the road, so the four places sit within thumb reach. */
export function BottomNav({ lang, view, onNavigate }: Pick<Props, 'lang' | 'view' | 'onNavigate'>) {
  const t = siteCopy[lang].nav;
  return (
    <nav aria-label={t.main} className="fixed inset-x-0 bottom-0 z-40 grid grid-cols-4 border-t border-line bg-white pb-[env(safe-area-inset-bottom)] md:hidden">
      {TABS.map((tab) => {
        const active = view === tab.view;
        return (
          <button key={tab.view} type="button" aria-current={active ? 'page' : undefined} onClick={() => onNavigate(tab.view)} className={`flex min-h-16 flex-col items-center justify-center gap-0.5 text-xs font-semibold ${active ? 'text-deep' : 'text-muted'}`}>
            <Icon name={tab.icon} size={24} weight={active ? 'fill' : 'regular'} aria-hidden="true" />
            {t[tab.view]}
          </button>
        );
      })}
    </nav>
  );
}

export function SiteFooter({ lang }: { lang: Lang }) {
  const t = siteCopy[lang].footer;
  return (
    <footer className="mt-auto bg-ink pb-[calc(4.5rem+env(safe-area-inset-bottom))] text-white md:pb-0">
      <div className="mx-auto flex max-w-7xl flex-col gap-2 px-4 py-8 sm:px-6 md:flex-row md:items-end md:justify-between">
        <div>
          <p className="heading text-xl">Go Phu Quoc, Go Paradise!</p>
          <p className="mt-1 max-w-prose text-sm text-sea">{t.about}</p>
        </div>
        <p className="text-sm text-sea">{t.map}</p>
      </div>
    </footer>
  );
}
