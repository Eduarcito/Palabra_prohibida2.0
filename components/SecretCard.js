import Icon from './Icon';
export default function SecretCard({
  word = 'volcán',
  forbidden = ['lava', 'montaña', 'fuego'],
  number = 1,
  art = 'volcano',
}) {
  return (
    <article className="secret-card">
      <div className="card-top">
        <span>TU PALABRA SECRETA</span>
        <span>#{String(number).padStart(2, '0')}</span>
      </div>
      <h2>{word}</h2>
      <img className="card-art" src={`/tarjetas/${art}.svg`} alt={`Ilustración de ${word}`} width="340" height="195" />
      <div className="forbidden">
        <p><span aria-hidden="true"><Icon name="ban" /></span> ESTAS NO SE VALEN</p>
        <ul>{forbidden.map(item => <li key={item}>{item}</li>)}</ul>
      </div>
      <p className="card-foot">Vos la sabés. La IA todavía no.</p>
    </article>
  );
}
