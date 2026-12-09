import { Link } from 'react-router-dom';
import { useEffect } from 'react';

export default function NotFound() {
  useEffect(() => {
    document.title = 'Page not found · Hivelet';
    const m = document.createElement('meta'); m.name = 'robots'; m.content = 'noindex'; document.head.appendChild(m);
    return () => m.remove();
  }, []);
  return (
    <main className="notfound">
      <p className="hud-label">ERROR 404 · RETURN TO SENDER</p>
      <h1>This page <span className="serif">flew off</span>.</h1>
      <p>Nothing lives at this address. Try the dashboard or the demo letter.</p>
      <div className="hero__ctas"><Link to="/" className="btn btn--honey">Back home</Link><Link to="/p" className="btn btn--line">Demo letter</Link></div>
    </main>
  );
}
