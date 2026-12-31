import type { Metadata, Viewport } from 'next';
import localFont from 'next/font/local';
import { ClerkProvider } from '@clerk/nextjs';
import InstallPrompt from '@/components/InstallPrompt';
import { CATCH_INSTALL } from '@/lib/install';
import './globals.css';

const hanken = localFont({ src: './hanken.woff2', variable: '--font-hanken', weight: '100 900', display: 'swap' });

export const metadata: Metadata = {
  metadataBase: new URL('https://strivo.win'),
  title: { default: 'Strivo. Make every rally count.', template: '%s | Strivo' },
  applicationName: 'Strivo',
  description: 'Strivo runs your badminton tournament, and gives every player a rating that moves with each match.',
  manifest: '/manifest.json',
  icons: { apple: '/strivo-icon-192.png' },
  appleWebApp: { capable: true, statusBarStyle: 'black-translucent', title: 'Strivo' },
};

export const viewport: Viewport = { width: 'device-width', initialScale: 1, viewportFit: 'cover', themeColor: '#060A09' };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <ClerkProvider
      signInUrl="/sign-in"
      signUpUrl="/sign-up"
      signInFallbackRedirectUrl="/"
      signUpFallbackRedirectUrl="/onboarding"
      afterSignOutUrl="/"
      appearance={{
        variables: {
          colorPrimary: '#060A09', colorForeground: '#060A09', colorMutedForeground: '#59635F', colorDanger: '#A3321F',
          colorBackground: '#F2F1EC', colorInput: '#FFFFFF', borderRadius: '14px', fontFamily: 'var(--font-hanken), Arial, sans-serif', fontSize: '16px',
        },
        elements: { rootBox: { width: '100%' }, cardBox: { width: '100%', maxWidth: '440px', boxShadow: 'none', border: 'none' }, card: { boxShadow: 'none', padding: '4px' }, formButtonPrimary: { minHeight: '52px', borderRadius: '999px' }, socialButtonsBlockButton: { minHeight: '50px' }, formFieldInput: { minHeight: '50px' } },
      }}
    >
      <html lang="en" className={hanken.variable}>
        <body>
          <script dangerouslySetInnerHTML={{ __html: CATCH_INSTALL }} />
          {children}
          <InstallPrompt />
        </body>
      </html>
    </ClerkProvider>
  );
}
