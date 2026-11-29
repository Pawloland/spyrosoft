import React, { useState, useEffect } from 'react';
import type { Language } from '../i18n.js';
import { translations } from '../i18n.js';
import { loginUser, registerUser } from '../api.js';
import type { User } from '../api.js';
import { useNavigate } from 'react-router-dom';
import { Lock, Mail, AlertCircle, X } from 'lucide-react';

interface AuthModalProps {
  lang: Language;
  isOpen: boolean;
  onClose: () => void;
  onSuccess: (user: User) => void;
  initialMode?: 'login' | 'register';
}

export const AuthModal: React.FC<AuthModalProps> = ({
  lang,
  isOpen,
  onClose,
  onSuccess,
  initialMode = 'login',
}) => {
  const t = translations[lang];
  const navigate = useNavigate();
  const [isRegister, setIsRegister] = useState(initialMode === 'register');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    setIsRegister(initialMode === 'register');
  }, [initialMode]);

  if (!isOpen) return null;

  const handleClose = () => {
    onClose();
    navigate('/');
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setLoading(true);

    try {
      if (isRegister) {
        await registerUser(email, password);
        const user = await loginUser(email, password);
        onSuccess(user);
        handleClose();
      } else {
        const user = await loginUser(email, password);
        onSuccess(user);
        handleClose();
      }
    } catch (err: any) {
      setError(err.message || t.errorGeneric);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="modal-overlay">
      <div className="modal-card">
        <button className="modal-close" onClick={handleClose}>
          <X size={20} />
        </button>
        <h2>{isRegister ? t.register : t.login}</h2>

        {error && (
          <div className="alert error">
            <AlertCircle size={18} /> {error}
          </div>
        )}

        <form onSubmit={handleSubmit} className="auth-form">
          <div className="form-group">
            <label>
              <Mail size={16} className="icon-inline" /> {t.email}
            </label>
            <input
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              required
              placeholder="user@example.com"
            />
          </div>

          <div className="form-group">
            <label>
              <Lock size={16} className="icon-inline" /> {t.password}
            </label>
            <input
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              required
              minLength={6}
              placeholder="******"
            />
          </div>

          <button type="submit" className="btn-primary full-width" disabled={loading}>
            {loading ? 'Processing...' : isRegister ? t.register : t.login}
          </button>
        </form>

        <div className="modal-footer">
          <button
            className="link-btn"
            onClick={() => {
              const nextMode = !isRegister;
              setIsRegister(nextMode);
              setError('');
              navigate(nextMode ? '/register' : '/login');
            }}
          >
            {isRegister ? t.haveAccount : t.needAccount}
          </button>
        </div>
      </div>
    </div>
  );
};
