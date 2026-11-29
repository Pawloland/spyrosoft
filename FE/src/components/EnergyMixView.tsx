import React, { useEffect, useState } from 'react';
import type { DailyMixSummary, ChargingWindowResult } from '../api.js';
import { fetchEnergyMix, fetchBestWindow, formatUtcToLocal } from '../api.js';
import type { Language } from '../i18n.js';
import { translations, formatHoursLabel, getFuelName } from '../i18n.js';
import { BatteryCharging, Zap, TrendingUp, AlertCircle, CheckCircle2 } from 'lucide-react';

interface EnergyMixViewProps {
  lang: Language;
  onBookWindow: (startsAt: string, endsAt: string, durationHours: number) => void;
  duration: number;
  setDuration: (d: number) => void;
  bestWindow: ChargingWindowResult | null;
  setBestWindow: (w: ChargingWindowResult | null) => void;
}

export const EnergyMixView: React.FC<EnergyMixViewProps> = ({
  lang,
  onBookWindow,
  duration,
  setDuration,
  bestWindow,
  setBestWindow,
}) => {
  const t = translations[lang];

  const [mix, setMix] = useState<DailyMixSummary[]>([]);
  const [loadingMix, setLoadingMix] = useState(true);
  const [mixError, setMixError] = useState('');

  const [loadingWindow, setLoadingWindow] = useState(false);
  const [windowError, setWindowError] = useState('');
  const [bookedSuccess, setBookedSuccess] = useState(false);

  useEffect(() => {
    fetchEnergyMix()
      .then((data) => {
        setMix(data);
        setLoadingMix(false);
      })
      .catch((err) => {
        setMixError(t.errorLoadingMix);
        setLoadingMix(false);
        console.error(err);
      });
  }, [t]);

  const handleFindWindow = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoadingWindow(true);
    setWindowError('');
    setBestWindow(null);
    setBookedSuccess(false);

    try {
      const res = await fetchBestWindow(duration);
      setBestWindow(res);
    } catch (err: any) {
      if (err.errorCode === 'INVALID_DURATION') {
        setWindowError(t.errorDuration);
      } else {
        setWindowError(err.message || t.errorGeneric);
      }
    } finally {
      setLoadingWindow(false);
    }
  };

  const getDayName = (index: number) => {
    if (index === 0) return t.today;
    if (index === 1) return t.tomorrow;
    return t.dayAfter;
  };

  return (
    <div className="energy-view">
      <section className="section-card">
        <div className="section-header">
          <h2>
            <TrendingUp className="icon-inline" /> {t.energyMixTitle}
          </h2>
          <p>{t.energyMixSubtitle}</p>
        </div>

        {loadingMix && <p className="loading">{t.loadingMix}</p>}
        {mixError && <p className="error-msg">{mixError}</p>}

        {!loadingMix && !mixError && (
          <div className="mix-grid">
            {mix.map((day, idx) => (
              <div key={day.date} className="mix-card">
                <div className="mix-card-title">
                  <h3>{getDayName(idx)}</h3>
                  <span className="date-badge">{day.date}</span>
                </div>
                <div className="clean-share-box">
                  <span className="clean-label">{t.totalCleanShare}</span>
                  <span className="clean-value">{day.totalCleanShare}%</span>
                </div>
                <div className="fuel-list">
                  {Object.entries(day.fuelAverages).map(([fuel, perc]) => {
                    const isClean = ['biomass', 'nuclear', 'hydro', 'wind', 'solar'].includes(fuel);
                    return (
                      <div key={fuel} className="fuel-row">
                        <span className={`fuel-name ${isClean ? 'clean-fuel' : ''}`}>
                          {getFuelName(fuel, lang)} {isClean ? '🌿' : ''}
                        </span>
                        <div className="progress-bar-bg">
                          <div
                            className={`progress-fill ${isClean ? 'clean' : 'fossil'}`}
                            style={{ width: `${Math.min(Math.max(perc, 0), 100)}%` }}
                          ></div>
                        </div>
                        <span className="fuel-perc">{perc}%</span>
                      </div>
                    );
                  })}
                </div>
                <div className="mix-footer">
                  {day.slotCount} {t.slots}
                </div>
              </div>
            ))}
          </div>
        )}
      </section>

      <section className="section-card">
        <div className="section-header">
          <h2>
            <BatteryCharging className="icon-inline" /> {t.bestWindowTitle}
          </h2>
          <p>{t.bestWindowSubtitle}</p>
        </div>

        <form onSubmit={handleFindWindow} className="window-form">
          <div className="form-group">
            <label htmlFor="duration-select">{t.chargingDuration}</label>
            <select
              id="duration-select"
              value={duration}
              onChange={(e) => setDuration(Number(e.target.value))}
            >
              {[1, 2, 3, 4, 5, 6].map((h) => (
                <option key={h} value={h}>
                  {formatHoursLabel(h, lang)}
                </option>
              ))}
            </select>
          </div>
          <button type="submit" className="btn-primary" disabled={loadingWindow}>
            <Zap size={16} /> {loadingWindow ? t.finding : t.findWindowBtn}
          </button>
        </form>

        {windowError && (
          <div className="alert error">
            <AlertCircle size={18} /> {windowError}
          </div>
        )}

        {bestWindow && (
          <div className="window-result-card">
            <h3>{t.bestWindowResult}</h3>
            <div className="result-details">
              <div className="detail-item">
                <span className="label">{t.startsAt}</span>
                <span className="val">
                  {bestWindow.startsAt}
                  <br />
                  <small>({formatUtcToLocal(bestWindow.startsAt)})</small>
                </span>
              </div>
              <div className="detail-item">
                <span className="label">{t.endsAt}</span>
                <span className="val">
                  {bestWindow.endsAt}
                  <br />
                  <small>({formatUtcToLocal(bestWindow.endsAt)})</small>
                </span>
              </div>
              <div className="detail-item highlight">
                <span className="label">{t.avgCleanShare}</span>
                <span className="val clean-val">{bestWindow.averageCleanShare}%</span>
              </div>
            </div>
            <button
              className="btn-success"
              onClick={() => {
                onBookWindow(bestWindow.startsAt, bestWindow.endsAt, bestWindow.durationHours);
                setBookedSuccess(true);
              }}
            >
              <CheckCircle2 size={16} /> {t.bookThisWindow}
            </button>
            {bookedSuccess && <p className="success-inline">{t.successCreated}</p>}
          </div>
        )}
      </section>
    </div>
  );
};
