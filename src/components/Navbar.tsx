import { useEffect, useState } from 'react';
import { Link, NavLink, useLocation } from 'react-router-dom';
import { Menu, X } from 'lucide-react';
import { KINDS, TREE_INFO } from '@/data/theme';

const LINKS = [
  ...KINDS.map((k) => ({ to: TREE_INFO[k].path, label: TREE_INFO[k].name, color: TREE_INFO[k].accent })),
  { to: '/learn', label: 'Learn', color: null },
  { to: '/compare', label: 'Compare', color: null },
  { to: '/challenges', label: 'Challenges', color: null },
];

export function Logo() {
  return (
    <svg viewBox="0 0 32 32" className="size-8" aria-hidden>
      <path d="M16 8 8 23M16 8l8 15" stroke="#7c8bbb" strokeWidth="2.2" />
      <circle cx="16" cy="8" r="5.4" fill="#a98bff" />
      <circle cx="8" cy="23" r="5.4" fill="#38c6f4" />
      <circle cx="24" cy="23" r="5.4" fill="#ff5468" />
    </svg>
  );
}

export function Navbar() {
  const [open, setOpen] = useState(false);
  const { pathname } = useLocation();
  useEffect(() => setOpen(false), [pathname]);
  const item = ({ isActive }: { isActive: boolean }) =>
    `flex items-center gap-2 rounded-lg px-3 py-2 font-semibold transition-colors ${isActive ? 'bg-ink-700 text-white' : 'text-haze hover:bg-ink-800 hover:text-white'}`;

  return (
    <header className="sticky top-0 z-40 h-15 border-b border-white/7 bg-ink-950/85 backdrop-blur-lg">
      <nav className="mx-auto flex h-full max-w-[1720px] items-center justify-between px-4" aria-label="Main">
        <Link to="/" className="flex items-center gap-2.5 font-display text-xl font-bold">
          <Logo />
          TreeSpace 3D
        </Link>
        <button type="button" className="btn btn-icon lg:hidden" onClick={() => setOpen(!open)} aria-expanded={open} aria-controls="menu" aria-label={open ? 'Close menu' : 'Open menu'}>
          {open ? <X className="size-5" /> : <Menu className="size-5" />}
        </button>
        <ul
          id="menu"
          className={`${open ? 'flex' : 'hidden'} absolute inset-x-0 top-full flex-col gap-1 border-b border-white/7 bg-ink-900 p-3 lg:static lg:flex lg:flex-row lg:border-0 lg:bg-transparent lg:p-0`}
        >
          {LINKS.map((l) => (
            <li key={l.to}>
              <NavLink to={l.to} className={item}>
                {l.color && <span className="size-2.5 rounded-full" style={{ background: l.color }} aria-hidden />}
                {l.label}
              </NavLink>
            </li>
          ))}
        </ul>
      </nav>
    </header>
  );
}
