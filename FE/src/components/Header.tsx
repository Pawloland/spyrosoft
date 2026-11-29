import React from 'react';
import type { Language } from '../i18n.js';
import { translations } from '../i18n.js';
import type { User } from '../api.js';
import { NavLink, useNavigate } from 'react-router-dom';
import { Sun, Moon, Globe, User as UserIcon, LogOut, UserX } from 'lucide-react';

interface HeaderProps {
  lang: Language;
  setLang: (lang: Language) => void;
  darkMode: boolean;
  setDarkMode: (dark: boolean) => void;
  currentUser: User | null;
  onDeleteAccount: () => void;
}

export const Header: React.FC<HeaderProps> = ({
  lang,
  setLang,
  darkMode,
  setDarkMode,
  currentUser,
  onDeleteAccount,
}) => {
  const t = translations[lang];
  const navigate = useNavigate();

  return (
    <header className="app-header">
      <div className="header-top">
        <div className="brand">
          <h1>⚡ EV Smart Charger</h1>
          <p>{t.subtitle}</p>
        </div>
        <div className="controls">
          {currentUser ? (
            <div className="user-badge">
              <span className="user-email">
                <UserIcon size={16} className="icon-inline" /> {currentUser.email}
              </span>
              <button className="btn-icon-sm" onClick={() => navigate('/logout')} title={t.logout}>
                <LogOut size={16} />
              </button>
              <button
                className="btn-danger-icon-sm"
                onClick={onDeleteAccount}
                title={t.deleteAccount}
              >
                <UserX size={16} />
              </button>
            </div>
          ) : (
            <button className="btn-primary-sm" onClick={() => navigate('/login')}>
              <UserIcon size={16} className="icon-inline" /> {t.login} / {t.register}
            </button>
          )}

          <button
            className="btn-icon"
            onClick={() => setLang(lang === 'en' ? 'pl' : 'en')}
            title="Switch Language"
          >
            <Globe size={18} />
            <span>{lang === 'en' ? 'PL' : 'EN'}</span>
          </button>
          <button
            className="btn-icon"
            onClick={() => setDarkMode(!darkMode)}
            title="Toggle Theme"
          >
            {darkMode ? <Sun size={18} /> : <Moon size={18} />}
            <span>{darkMode ? t.themeLight : t.themeDark}</span>
          </button>
        </div>
      </div>

      <nav className="nav-tabs">
        <NavLink
          to="/"
          end
          className={({ isActive }) => `tab-btn ${isActive ? 'active' : ''}`}
        >
          {t.tabEnergy}
        </NavLink>
        <NavLink
          to="/reservations"
          className={({ isActive }) => `tab-btn ${isActive ? 'active' : ''}`}
        >
          {t.tabReservations}
        </NavLink>
        <NavLink
          to="/calendar"
          className={({ isActive }) => `tab-btn ${isActive ? 'active' : ''}`}
        >
          {t.tabCalendar}
        </NavLink>
      </nav>
    </header>
  );
};
