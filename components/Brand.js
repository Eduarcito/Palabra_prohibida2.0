import Link from 'next/link';

export default function Brand() {
  return <header className="site-header"><Link className="brand" href="/" aria-label="La palabra prohibida, inicio"><span className="brand-mark" aria-hidden="true">✳</span><span>la palabra<br /><strong>prohibida.</strong></span></Link><span className="header-note">INGENIO HUMANO × INTELIGENCIA ARTIFICIAL</span><span className="edition">VOL. 01 <span aria-hidden="true">↗</span></span></header>;
}
