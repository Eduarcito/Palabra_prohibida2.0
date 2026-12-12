import Brand from '../../components/Brand';
import SecretCard from '../../components/SecretCard';
import Icon from '../../components/Icon';
import { PlayLink } from '../../components/Music';
import { ANIME_CARDS } from '../../lib/anime';

export const metadata = { title: 'Especial de anime · La palabra prohibida' };

export default function AnimePage() {
  return <div className="shell"><Brand /><main className="landing">
    <section className="hero-copy">
      <p className="eyebrow">JUJUTSU KAISEN × KIMETSU NO YAIBA</p>
      <h1>Especial de <span>anime.</span></h1>
      <p className="intro">Dos series, dieciocho personajes. Conseguí que la IA diga el nombre de tu tarjeta en cinco pistas.</p>
      <PlayLink className="button primary start-button" href="/jugar?mazo=anime">Jugá solo <Icon name="arrow" /></PlayLink>
      <PlayLink className="button friends-button" href="/salas?mazo=anime">Jugá con amigos <Icon name="guest" /></PlayLink>
      <p className="small-note">En salas, todos comparten diez tarjetas del especial.</p>
    </section>
    <section className="hero-card" aria-label="Ejemplo de personaje">
      <SecretCard {...ANIME_CARDS[2]} number={3} />
    </section>
  </main></div>;
}
