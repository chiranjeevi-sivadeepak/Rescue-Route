import './globals.css';
import 'leaflet/dist/leaflet.css';

export const metadata = {
  title: 'Rescue Route — Emergency Response',
  description:
    'Live emergency command center for SOS response, road conditions, and multi-agent relief dispatch.',
  icons: {
    icon: '/rescue-route-navigation-emblem.webp',
  },
};

export default function RootLayout({ children }) {
  return (
    <html lang="en" className="dark">
      <body className="antialiased bg-[#090d16] text-slate-100">
        {children}
      </body>
    </html>
  );
}
