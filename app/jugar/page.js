import Brand from '../../components/Brand';
import Game from '../../components/Game';

export const metadata = { title: 'Jugá · La palabra prohibida', robots: { index: false, follow: true } };
export default async function PlayPage({ searchParams }) {
  const anime = (await searchParams).mazo === 'anime';
  return <div className="shell"><Brand /><Game key={String(anime)} anime={anime} /></div>;
}
