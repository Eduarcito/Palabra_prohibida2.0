import Icon from './Icon';
import Link from 'next/link';

export default function Brand() {
  return <header className="site-header"><Link className="brand" href="/" aria-label="La palabra prohibida, inicio"><span className="brand-mark" aria-hidden="true"><Icon name="spark" /></span><span>la palabra<br /><strong>prohibida.</strong></span></Link><span className="header-note">INGENIO HUMANO × INTELIGENCIA ARTIFICIAL</span><span className="edition"><Icon name="cards" /> 35 tarjetas</span></header>;
}
