import './globals.css';
import './poster.css';
import { MusicProvider } from '../components/Music';

const description = 'Conseguí que la IA adivine tu palabra en cinco pistas, sin usar las tres palabras prohibidas';

export const metadata = {
  title: 'La palabra prohibida',
  description,
  applicationName: 'La palabra prohibida',
  openGraph: { title: 'La palabra prohibida', description, locale: 'es_SV', type: 'website' },
  twitter: { card: 'summary', title: 'La palabra prohibida', description },
};

export const viewport = { width: 'device-width', initialScale: 1, themeColor: '#211040' };

export default function RootLayout({ children }) {
  return <html lang="es-SV"><body><MusicProvider>{children}</MusicProvider></body></html>;
}
