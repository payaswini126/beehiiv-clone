import { StrictMode, useEffect } from 'react';
import { createRoot } from 'react-dom/client';
import { BrowserRouter, Route, Routes, useLocation } from 'react-router-dom';
import Landing from './pages/Landing';
import Dashboard from './pages/Dashboard';
import Publication from './pages/Publication';
import WebPost from './pages/WebPost';
import NotFound from './pages/NotFound';
import { startLenis, scrollToTop } from './lib/smooth';
import 'lenis/dist/lenis.css';
import './styles.css';

const TITLES: Record<string, string> = {
  '/': 'Hivelet: Newsletter Platform with A/B Tests (beehiiv Clone)',
  '/dashboard': 'Dashboard · Hivelet',
};

function Shell() {
  const { pathname } = useLocation();
  useEffect(() => { startLenis(); }, []);
  useEffect(() => { scrollToTop(); if (TITLES[pathname]) document.title = TITLES[pathname]; }, [pathname]);
  return (
    <Routes>
      <Route path="/" element={<Landing />} />
      <Route path="/dashboard" element={<Dashboard />} />
      <Route path="/p" element={<Publication />} />
      <Route path="/p/:slug" element={<WebPost />} />
      <Route path="*" element={<NotFound />} />
    </Routes>
  );
}

createRoot(document.getElementById('root')!).render(<StrictMode><BrowserRouter><Shell /></BrowserRouter></StrictMode>);
