import type { Metadata, Viewport } from 'next';
import Script from 'next/script';
import './portal.css';
import './login.css';

export const metadata: Metadata = {
  title: 'ToolsBunny Digital Office',
  robots: { index: false, follow: false },
  icons: [{ rel: 'icon', url: '/favicon.ico', sizes: '32x32' }, { rel: 'icon', url: '/favicon.svg', type: 'image/svg+xml' }],
};
export const viewport: Viewport = { width: 'device-width', initialScale: 1, viewportFit: 'cover' };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <head>
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="" />
        <link href="https://fonts.googleapis.com/css2?family=Bricolage+Grotesque:wght@700;800&family=Inter:wght@400;600;700&display=swap" rel="stylesheet" />
      </head>
      <body>
        <Script src="/config.js" strategy="beforeInteractive" />
        {children}
      </body>
    </html>
  );
}
