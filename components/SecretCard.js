export default function SecretCard({
  word = 'volcán',
  forbidden = ['lava', 'montaña', 'fuego'],
  number = 1,
  art = 'volcano',
  kind,
}) {
  return (
    <article className="secret-card" data-kind={kind}>
      <div className="card-top">
        <span>{kind === 'serie' ? 'Adiviná la serie' : kind === 'personaje' ? 'Adiviná el personaje' : 'Tu palabra secreta'}</span>
        <span>#{String(number).padStart(2, '0')}</span>
      </div>
      <h2>{word}</h2>
      <img className="card-art" src={`/tarjetas/${art}.svg`} alt={`Ilustración de ${word}`} width="340" height="195" />
      <div className="forbidden">
        <p>No podés usar</p>
        <ul>{forbidden.map(item => <li key={item}>{item}</li>)}</ul>
      </div>
    </article>
  );
}
