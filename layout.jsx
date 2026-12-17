import './globals.css';

export const metadata = {
  title: 'CFHS Alumni Election Portal',
  description: 'Official candidate registration and alumni voting portal for Christian Foundation High School Alumni Association.'
};

export default function RootLayout({ children }) {
  return <html lang="en"><body>{children}</body></html>;
}
