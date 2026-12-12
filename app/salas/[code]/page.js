import Brand from '../../../components/Brand';
import Game from '../../../components/Game';

export default async function RoomPage({ params }) {
  const { code } = await params;
  return <div className="shell"><Brand /><Game key={code} roomCode={code.toUpperCase()} /></div>;
}
