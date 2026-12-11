import Brand from '../../components/Brand';
import Game from '../../components/Game';

export const metadata = { title: 'Jugá · La palabra prohibida', robots: { index: false, follow: true } };
export default function PlayPage() {
  return <div className="shell"><Brand /><Game /></div>;
}
