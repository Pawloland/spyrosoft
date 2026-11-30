import { useState, useEffect } from 'react';
import { translations } from './i18n.js';
import type { Language } from './i18n.js';
import { Header } from './components/Header.js';
import { EnergyMixView } from './components/EnergyMixView.js';
import { ReservationsView } from './components/ReservationsView.js';
import { CalendarView } from './components/CalendarView.js';
import { AuthModal } from './components/AuthModal.js';
import { getCurrentUser, logoutUser, deleteAccount } from './api.js';
import type { ChargingWindowResult, User } from './api.js';
import { BrowserRouter, Routes, Route, Link, useNavigate, useLocation } from 'react-router-dom';
import './App.css';

function MainApp() {
  const [lang, setLang] = useState<Language>(() => {
    const browserLang = navigator.language || navigator.languages?.[0] || 'en';
    return browserLang.toLowerCase().startsWith('pl') ? 'pl' : 'en';
  });

  const [darkMode, setDarkMode] = useState<boolean>(() => {
    return window.matchMedia('(prefers-color-scheme: dark)').matches;
  });

  const [currentUser, setCurrentUser] = useState<User | null>(null);
  const navigate = useNavigate();
  const location = useLocation();

  // Persisted Best Charging Window state across tab switches
  const [duration, setDuration] = useState<number>(3);
  const [bestWindow, setBestWindow] = useState<ChargingWindowResult | null>(null);

  const [prefillStart, setPrefillStart] = useState<string | undefined>();
  const [prefillEnd, setPrefillEnd] = useState<string | undefined>();
  const [prefillDuration, setPrefillDuration] = useState<number | undefined>();

  useEffect(() => {
    if (darkMode) {
      document.documentElement.setAttribute('data-theme', 'dark');
    } else {
      document.documentElement.setAttribute('data-theme', 'light');
    }
  }, [darkMode]);

  useEffect(() => {
    getCurrentUser()
      .then((user) => setCurrentUser(user))
      .catch(() => setCurrentUser(null));
  }, []);

  const handleBookWindow = (startsAt: string, endsAt: string, dur: number) => {
    setPrefillStart(startsAt);
    setPrefillEnd(endsAt);
    setPrefillDuration(dur);
    navigate('/reservations');
  };

  const handleLogout = async () => {
    await logoutUser();
    setCurrentUser(null);
    navigate('/');
  };

  const handleDeleteAccount = async () => {
    if (window.confirm(lang === 'pl' ? 'Czy na pewno chcesz usunąć swoje konto?' : 'Are you sure you want to delete your account?')) {
      try {
        await deleteAccount();
        setCurrentUser(null);
        navigate('/');
      } catch (err: any) {
        alert(err.message || 'Failed to delete account');
      }
    }
  };

  const isLoginRoute = location.pathname === '/login';
  const isRegisterRoute = location.pathname === '/register';

  return (
    <div className={`app-container ${darkMode ? 'dark' : 'light'}`}>
      <Header
        lang={lang}
        setLang={setLang}
        darkMode={darkMode}
        setDarkMode={setDarkMode}
        currentUser={currentUser}
        onDeleteAccount={handleDeleteAccount}
      />

      <main className="main-content">
        <Routes>
          <Route
            path="/"
            element={
              <EnergyMixView
                lang={lang}
                onBookWindow={handleBookWindow}
                duration={duration}
                setDuration={setDuration}
                bestWindow={bestWindow}
                setBestWindow={setBestWindow}
              />
            }
          />
          <Route
            path="/reservations"
            element={
              <ReservationsView
                lang={lang}
                prefillStart={prefillStart}
                prefillEnd={prefillEnd}
                prefillDuration={prefillDuration}
                currentUser={currentUser}
                onLoginPrompt={() => navigate('/login')}
              />
            }
          />
          <Route path="/calendar" element={<CalendarView lang={lang} />} />
          <Route
            path="/login"
            element={
              <EnergyMixView
                lang={lang}
                onBookWindow={handleBookWindow}
                duration={duration}
                setDuration={setDuration}
                bestWindow={bestWindow}
                setBestWindow={setBestWindow}
              />
            }
          />
          <Route
            path="/register"
            element={
              <EnergyMixView
                lang={lang}
                onBookWindow={handleBookWindow}
                duration={duration}
                setDuration={setDuration}
                bestWindow={bestWindow}
                setBestWindow={setBestWindow}
              />
            }
          />
          <Route path="/logout" element={<LogoutHandler onLogout={handleLogout} />} />
          <Route
            path="*"
            element={
              <section className="section-card not-found-page">
                <h2>404 - {translations[lang].notFoundTitle}</h2>
                <p>{translations[lang].notFoundMessage}</p>
                <Link className="btn-primary" to="/">
                  {translations[lang].backHome}
                </Link>
              </section>
            }
          />
        </Routes>
      </main>

      <AuthModal
        lang={lang}
        isOpen={isLoginRoute || isRegisterRoute}
        onClose={() => navigate('/')}
        onSuccess={(user) => setCurrentUser(user)}
        initialMode={isRegisterRoute ? 'register' : 'login'}
      />

      <footer className="app-footer">
        <p>EV Smart Charger & UK Energy Mix Dashboard - Spyrosoft Recruits Assessment</p>
      </footer>
    </div>
  );
}

function LogoutHandler({ onLogout }: { onLogout: () => void }) {
  useEffect(() => {
    onLogout();
  }, [onLogout]);
  return null;
}

export function App() {
  return (
    <BrowserRouter>
      <MainApp />
    </BrowserRouter>
  );
}

export default App;
