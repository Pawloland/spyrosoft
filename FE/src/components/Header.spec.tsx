import { describe, it, expect, vi } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import { BrowserRouter } from 'react-router-dom';
import { Header } from './Header.js';

describe('Header Component', () => {
  it('renders brand title and navigation links', () => {
    render(
      <BrowserRouter>
        <Header
          lang="en"
          setLang={vi.fn()}
          darkMode={false}
          setDarkMode={vi.fn()}
          currentUser={null}
          onDeleteAccount={vi.fn()}
        />
      </BrowserRouter>,
    );

    expect(screen.getByText(/EV Smart Charger/i)).toBeDefined();
    expect(screen.getByRole('link', { name: /Energy Mix & Best Window/i })).toBeDefined();
    expect(screen.getByRole('link', { name: /Charger Reservations/i })).toBeDefined();
    expect(screen.getByRole('link', { name: /Calendar View/i })).toBeDefined();
  });

  it('toggles language when language button is clicked', () => {
    const setLang = vi.fn();
    render(
      <BrowserRouter>
        <Header
          lang="en"
          setLang={setLang}
          darkMode={false}
          setDarkMode={vi.fn()}
          currentUser={null}
          onDeleteAccount={vi.fn()}
        />
      </BrowserRouter>,
    );

    const langBtn = screen.getByTitle('Switch Language');
    fireEvent.click(langBtn);
    expect(setLang).toHaveBeenCalledWith('pl');
  });

  it('renders logged in user email and logout button', () => {
    const onDeleteAccount = vi.fn();
    render(
      <BrowserRouter>
        <Header
          lang="en"
          setLang={vi.fn()}
          darkMode={false}
          setDarkMode={vi.fn()}
          currentUser={{ id: 1, email: 'user@example.com' }}
          onDeleteAccount={onDeleteAccount}
        />
      </BrowserRouter>,
    );

    expect(screen.getByText(/user@example.com/i)).toBeDefined();
    expect(screen.getByTitle('Log Out')).toBeDefined();
    fireEvent.click(screen.getByTitle('Delete Account'));
    expect(onDeleteAccount).toHaveBeenCalledOnce();
  });

  it('navigates guests to login and toggles the theme in either direction', () => {
    const setDarkMode = vi.fn();
    render(
      <BrowserRouter>
        <Header
          lang="en"
          setLang={vi.fn()}
          darkMode
          setDarkMode={setDarkMode}
          currentUser={null}
          onDeleteAccount={vi.fn()}
        />
      </BrowserRouter>,
    );

    fireEvent.click(screen.getByRole('button', { name: /Log In \/ Register/i }));
    fireEvent.click(screen.getByTitle('Toggle Theme'));
    expect(setDarkMode).toHaveBeenCalledWith(false);
  });

  it('toggles light mode to dark mode', () => {
    const setDarkMode = vi.fn();
    render(
      <BrowserRouter>
        <Header
          lang="en"
          setLang={vi.fn()}
          darkMode={false}
          setDarkMode={setDarkMode}
          currentUser={null}
          onDeleteAccount={vi.fn()}
        />
      </BrowserRouter>,
    );

    fireEvent.click(screen.getByTitle('Toggle Theme'));
    expect(setDarkMode).toHaveBeenCalledWith(true);
  });
});
