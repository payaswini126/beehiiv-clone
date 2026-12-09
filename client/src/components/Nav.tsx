import { useEffect, useState } from 'react';
import { Link, NavLink } from 'react-router-dom';

export default function Nav({ tone = 'dark' }: { tone?: 'dark' | 'light' }) {
  const [small, setSmall] = useState(false);
  useEffect(() => {
    const on = () => setSmall(window.scrollY > 40);
    on(); window.addEventListener('scroll', on, { passive: true });
    return () => window.removeEventListener('scroll', on);
  }, []);
  return (
    <header className={`nav nav--${tone} ${small ? 'nav--small' : ''}`}>
      <Link to="/" className="brand" aria-label="Hivelet home"><span className="brand__mark" aria-hidden="true">⬢</span><span>Hivelet</span></Link>
      <nav aria-label="Main">
        <a href="/#features" className="nav__link hide-sm">Features</a>
        <NavLink to="/p" className="nav__link hide-sm">Read the demo letter</NavLink>
        <NavLink to="/dashboard" className="btn btn--honey btn--sm">Open dashboard</NavLink>
      </nav>
    </header>
  );
}
