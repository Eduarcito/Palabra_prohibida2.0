import Brand from '../../components/Brand';
import RoomLobby from '../../components/RoomLobby';

export const metadata = { title: 'Salas · La palabra prohibida' };
export default async function RoomsPage({ searchParams }) {
  const { codigo } = await searchParams;
  return <div className="shell"><Brand /><RoomLobby initialCode={typeof codigo === 'string' ? codigo.slice(0,8) : ''} /></div>;
}
