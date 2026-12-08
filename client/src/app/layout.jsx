import './globals.css';
import 'leaflet/dist/leaflet.css';

export const metadata = {
  title: 'ReliefSwarm — Emergency Response Command',
  description:
    'Live emergency command center for SOS response, road conditions, and multi-agent relief dispatch.',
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
