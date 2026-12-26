import type { Metadata, Viewport } from 'next';
import { Be_Vietnam_Pro, Phudu } from 'next/font/google';
import './globals.css';
import ErrorReports from '../components/ui/ErrorReports';
import ExtensionCleaner from '../components/ui/ExtensionCleaner';
import AuthProvider from '../lib/auth';
import ToastProvider from '../components/ui/Toast';

const beVietnamPro = Be_Vietnam_Pro({
  subsets: ['latin', 'vietnamese'],
  weight: ['400', '600', '700'],
  display: 'swap',
  variable: '--font-body',
});

/** Drawn from Vietnamese hand-painted signs; used for large headings only. */
const phudu = Phudu({ subsets: ['latin', 'vietnamese'], display: 'swap', variable: '--font-heading' });

export const metadata: Metadata = {
  metadataBase: new URL('https://gopu.vn'),
  title: {
    default: 'GOPU — Go Phu Quoc, Go Paradise!',
    template: '%s · GOPU',
  },
  description: 'GOPU bắt đầu từ Phú Quốc, hướng đến những thiên đường du lịch khác trong tương lai.',
  applicationName: 'GOPU',
  openGraph: {
    type: 'website',
    siteName: 'GOPU',
    locale: 'vi_VN',
    alternateLocale: ['en_US'],
    title: 'GOPU — Go Phu Quoc, Go Paradise!',
    description: 'Khám phá, đặt và nhận hỗ trợ cho dịch vụ tại Phú Quốc trên một nền tảng duy nhất.',
    images: [{ url: '/brand/gopu-share.png', width: 1200, height: 630, alt: 'GOPU' }],
  },
  twitter: { card: 'summary_large_image' },
  robots: { index: true, follow: true },
};

export const viewport: Viewport = {
  width: 'device-width',
  initialScale: 1,
  viewportFit: 'cover',
  themeColor: '#a9dde4',
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  const isDev = process.env.NODE_ENV === 'development';
  return (
    <html lang="vi" className={`${beVietnamPro.variable} ${phudu.variable}`} suppressHydrationWarning={isDev}>
      {/* In the head, so it runs before React compares the page with the server HTML. */}
      {isDev && <head><ExtensionCleaner /></head>}
      <body suppressHydrationWarning={isDev}>
        <ErrorReports />
        <ToastProvider><AuthProvider>{children}</AuthProvider></ToastProvider>
      </body>
    </html>
  );
}
