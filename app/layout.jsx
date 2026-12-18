import './globals.css';

export const metadata = {
  title: 'CFHS Alumni Election Portal',
  description: 'Official candidate registration and alumni voting portal for Christian Foundation High School Alumni Association.',
  manifest: '/manifest.webmanifest',
  icons: {
    icon: [
      { url: '/icon-192.png', sizes: '192x192', type: 'image/png' },
      { url: '/icon-512.png', sizes: '512x512', type: 'image/png' }
    ],
    apple: '/apple-touch-icon.png'
  },
  appleWebApp: {
    capable: true,
    title: 'CFHS Alumni',
    statusBarStyle: 'default'
  }
};

export const viewport = {
  themeColor: '#102b46'
};

export default function RootLayout({ children }) {
  return <html lang="en"><body>{children}</body></html>;
}
