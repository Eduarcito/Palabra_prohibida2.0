export function Volcano() {
  return <svg className="card-art" viewBox="0 0 340 195" role="img" aria-label="Ilustración de un volcán"><circle cx="249" cy="46" r="27" fill="#eedb87"/><path d="M40 175 146 53l39 4 113 118Z" fill="#8b7aa6"/><path d="m146 53 39 4 40 54-39-15-18 12-25-19-26 3Z" fill="#eee5d6"/><path d="m168 69-20 42 14 22-11 42h35l-9-49 12-17Z" fill="#e68c7e"/><path d="M9 178q61-32 114-10t109-8 99 17v18H9Z" fill="#b3c59b"/><path d="M165 38q-17-15-1-27m16 28q17-12 4-26" fill="none" stroke="#b9acc5" strokeWidth="7" strokeLinecap="round"/><path d="m55 59 5-8 5 8m18-24 5-8 5 8" fill="none" stroke="#a997b3" strokeWidth="2"/></svg>;
}

export default function SecretCard({ word = 'volcán', forbidden = ['lava', 'montaña', 'fuego'], number = 1, art = 'volcano' }) {
  return <article className="secret-card"><div className="card-top"><span>TU PALABRA SECRETA</span><span>#{String(number).padStart(2, '0')}</span></div><h2>{word}</h2>{art === 'volcano' ? <Volcano /> : <img className="card-art" src={`/tarjetas/${art}.svg`} alt={`Ilustración de ${word}`} />}<div className="forbidden"><p><span aria-hidden="true">⊘</span> ESTAS NO SE VALEN</p><ul>{forbidden.map(item => <li key={item}>{item}</li>)}</ul></div><p className="card-foot">Vos la sabés. La IA todavía no.</p></article>;
}
