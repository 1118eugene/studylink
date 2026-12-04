import { useState } from 'react';
import { Link, NavLink } from 'react-router-dom';
import logo from '../assets/images/studylinklogo.webp';
import DownloadAppLink from './DownloadAppLink';
import ThemeToggle from './ThemeToggle';

const links = [
  { label: 'Home', path: '/' },
  { label: 'About', path: '/about' },
  { label: 'Contact', path: '/contact' },
];

function Header() {
  const [menuOpen, setMenuOpen] = useState(false);

  return (
    <header className="site-header public-header">
      <div className={`container header-inner${menuOpen ? ' header-inner--menu-open' : ''}`}>
        <div className="header-brand">
          <div className="logo-brand">
            <img src={logo} alt="StudyLink logo" className="brand-image header-brand-image" />
            <span className="brand-text">StudyLink</span>
          </div>
          <p className="subtle">University collaboration for students.</p>
        </div>

        <button
          type="button"
          className="public-menu-toggle"
          aria-label={menuOpen ? 'Close navigation' : 'Open navigation'}
          aria-controls="public-navigation"
          aria-expanded={menuOpen}
          onClick={() => setMenuOpen((open) => !open)}
        >
          <span aria-hidden="true">{menuOpen ? '\u2715' : '\u2630'}</span>
        </button>

        <nav className="public-nav" id="public-navigation">
          {links.map((link) => (
            <NavLink
              key={link.path}
              to={link.path}
              className={({ isActive }) => (isActive ? 'nav-link active' : 'nav-link')}
              onClick={() => setMenuOpen(false)}
            >
              {link.label}
            </NavLink>
          ))}
        </nav>

        <div className="public-actions">
          <ThemeToggle />
          <Link to="/login" className="button button-secondary button-sm" onClick={() => setMenuOpen(false)}>Sign in</Link>
          <Link to="/admin/login" className="button button-secondary button-sm" onClick={() => setMenuOpen(false)}>Admin sign in</Link>
          <DownloadAppLink className="button button-secondary button-sm" onClick={() => setMenuOpen(false)} />
          <Link to="/signup" className="button button-primary button-sm" onClick={() => setMenuOpen(false)}>Create account</Link>
        </div>
      </div>
    </header>
  );
}

export default Header;
