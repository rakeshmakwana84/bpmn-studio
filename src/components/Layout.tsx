import { useState } from 'react';
import { Link, NavLink, Outlet, useLocation } from 'react-router';
import { Menu, X } from 'lucide-react';
import { SITE } from '../config/site';
import Logo from './Logo';

const NAV = [
  { to: '/studio', label: 'Studio' },
  { to: '/examples', label: 'Examples' },
  { to: '/case-study', label: 'Case study' },
  { to: '/symbols', label: 'Symbol guide' },
];

export default function Layout() {
  const [open, setOpen] = useState(false);
  const { pathname } = useLocation();
  const fullHeight = pathname === '/studio';

  return (
    <div className={fullHeight ? 'flex h-full flex-col' : 'flex min-h-full flex-col'}>
      <header className="sticky top-0 z-40 border-b border-slate-200/80 bg-white/80 backdrop-blur">
        <div className="mx-auto flex h-14 max-w-7xl items-center justify-between px-4 sm:px-6">
          <Link to="/" className="flex items-center gap-2 font-semibold tracking-tight" onClick={() => setOpen(false)}>
            <Logo className="h-7 w-7" />
            <span>{SITE.name}</span>
          </Link>
          <nav className="hidden items-center gap-1 sm:flex">
            {NAV.map((n) => (
              <NavLink
                key={n.to}
                to={n.to}
                className={({ isActive }) =>
                  `rounded-lg px-3 py-1.5 text-sm font-medium transition ${
                    isActive ? 'bg-indigo-50 text-indigo-700' : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
                  }`
                }
              >
                {n.label}
              </NavLink>
            ))}
            <a
              href={SITE.githubUrl}
              target="_blank"
              rel="noreferrer"
              className="ml-2 rounded-lg p-2 text-slate-500 hover:bg-slate-100 hover:text-slate-900"
              aria-label="Source code on GitHub"
            >
              <svg viewBox="0 0 16 16" className="h-4 w-4" fill="currentColor" aria-hidden="true">
                <path d="M8 0C3.58 0 0 3.58 0 8c0 3.54 2.29 6.53 5.47 7.59.4.07.55-.17.55-.38 0-.19-.01-.82-.01-1.49-2.01.37-2.53-.49-2.69-.94-.09-.23-.48-.94-.82-1.13-.28-.15-.68-.52-.01-.53.63-.01 1.08.58 1.23.82.72 1.21 1.87.87 2.33.66.07-.52.28-.87.51-1.07-1.78-.2-3.64-.89-3.64-3.95 0-.87.31-1.59.82-2.15-.08-.2-.36-1.02.08-2.12 0 0 .67-.21 2.2.82.64-.18 1.32-.27 2-.27.68 0 1.36.09 2 .27 1.53-1.04 2.2-.82 2.2-.82.44 1.1.16 1.92.08 2.12.51.56.82 1.27.82 2.15 0 3.07-1.87 3.75-3.65 3.95.29.25.54.73.54 1.48 0 1.07-.01 1.93-.01 2.2 0 .21.15.46.55.38A8.013 8.013 0 0016 8c0-4.42-3.58-8-8-8z" />
              </svg>
            </a>
          </nav>
          <button className="rounded-lg p-2 text-slate-600 sm:hidden" onClick={() => setOpen(!open)} aria-label="Menu">
            {open ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
          </button>
        </div>
        {open && (
          <nav className="border-t border-slate-200 bg-white px-4 py-2 sm:hidden">
            {NAV.map((n) => (
              <NavLink key={n.to} to={n.to} onClick={() => setOpen(false)} className="block rounded-lg px-3 py-2 text-sm font-medium text-slate-700 hover:bg-slate-100">
                {n.label}
              </NavLink>
            ))}
          </nav>
        )}
      </header>

      <main className={fullHeight ? 'min-h-0 flex-1' : 'flex-1'}>
        <Outlet />
      </main>

      {!fullHeight && (
        <footer className="border-t border-slate-200 bg-white">
          <div className="mx-auto flex max-w-7xl flex-col gap-2 px-4 py-6 text-sm text-slate-500 sm:flex-row sm:items-center sm:justify-between sm:px-6">
            <p>
              Built by{' '}
              <a className="underline hover:text-slate-700" href={SITE.linkedinUrl} target="_blank" rel="noreferrer">
                {SITE.author}
              </a>{' '}
              · Diagrams rendered with{' '}
              <a className="underline hover:text-slate-700" href="https://bpmn.io" target="_blank" rel="noreferrer">
                bpmn-js
              </a>
            </p>
            <p>BPMN 2.0 is a standard of the Object Management Group (OMG).</p>
          </div>
        </footer>
      )}
    </div>
  );
}
