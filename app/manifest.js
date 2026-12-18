export default function manifest() {
  return {
    name: 'CFHS Alumni Election Portal',
    short_name: 'CFHS Alumni',
    description: 'Christian Foundation High School Alumni Association election portal.',
    start_url: '/',
    display: 'standalone',
    background_color: '#f7f5f0',
    theme_color: '#102b46',
    icons: [
      {
        src: '/icon-192.png',
        sizes: '192x192',
        type: 'image/png'
      },
      {
        src: '/icon-512.png',
        sizes: '512x512',
        type: 'image/png'
      }
    ]
  };
}
