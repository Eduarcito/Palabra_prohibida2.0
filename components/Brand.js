import Link from 'next/link';
import MusicButton from './Music';

export default function Brand({ code }) {
  return <header className="poster-header">
    <Link href="/" aria-label="La palabra prohibida, inicio" className="poster-brand">
      <span aria-hidden="true" className="brand-rays" />
      La palabra prohibida
      <span aria-hidden="true" className="brand-rays" />
    </Link>
    {code && <span className="poster-code">Sala {code.toUpperCase()}</span>}
    <MusicButton />
  </header>;
}
