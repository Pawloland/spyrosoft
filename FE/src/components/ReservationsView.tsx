import React, { useEffect, useState, useCallback } from 'react';
import type { Charger, Reservation, User } from '../api.js';
import {
  fetchChargers,
  fetchReservations,
  createReservation,
  cancelReservation,
  formatUtcToLocal,
} from '../api.js';
import type { Language } from '../i18n.js';
import { translations, formatHoursLabel } from '../i18n.js';
import { Calendar, Clock, MapPin, Trash2, AlertCircle, CheckCircle2, PlusCircle } from 'lucide-react';

interface ReservationsViewProps {
  lang: Language;
  prefillStart?: string;
  prefillEnd?: string;
  prefillDuration?: number;
  currentUser: User | null;
  onLoginPrompt: () => void;
}

export const ReservationsView: React.FC<ReservationsViewProps> = ({
  lang,
  prefillStart,
  prefillDuration,
  currentUser,
  onLoginPrompt,
}) => {
  const t = translations[lang];

  const [chargers, setChargers] = useState<Charger[]>([]);
  const [reservations, setReservations] = useState<Reservation[]>([]);
  const [loading, setLoading] = useState(true);

  const [selectedChargerId, setSelectedChargerId] = useState<number>(1);
  const [startsAt, setStartsAt] = useState<string>('');
  const [durationHours, setDurationHours] = useState<number>(2);

  const [creating, setCreating] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string>('');
  const [successMsg, setSuccessMsg] = useState<string>('');
  const [cancellingId, setCancellingId] = useState<number | null>(null);

  const loadData = useCallback(async () => {
    try {
      const [chData, resData] = await Promise.all([fetchChargers(), fetchReservations()]);
      setChargers(chData);
      if (chData.length > 0 && !selectedChargerId) {
        setSelectedChargerId(chData[0].id);
      }
      setReservations(resData);
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  }, [selectedChargerId]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  useEffect(() => {
    if (prefillStart) {
      try {
        const d = new Date(prefillStart);
        const isoLocal = new Date(d.getTime() - d.getTimezoneOffset() * 60000)
          .toISOString()
          .slice(0, 16);
        setStartsAt(isoLocal);
      } catch {
        setStartsAt(prefillStart.slice(0, 16));
      }
    } else if (!startsAt) {
      const now = new Date();
      now.setHours(now.getHours() + 1, 0, 0, 0);
      const isoLocal = new Date(now.getTime() - now.getTimezoneOffset() * 60000)
        .toISOString()
        .slice(0, 16);
      setStartsAt(isoLocal);
    }
    if (prefillDuration) {
      setDurationHours(prefillDuration);
    }
  }, [prefillStart, prefillDuration]);

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!currentUser) {
      onLoginPrompt();
      return;
    }

    setErrorMsg('');
    setSuccessMsg('');
    setCreating(true);

    try {
      if (!startsAt) {
        throw { errorCode: 'INVALID_INPUT', message: 'Start time is required' };
      }

      const startDate = new Date(startsAt);
      if (isNaN(startDate.getTime())) {
        throw { errorCode: 'INVALID_DATE_FORMAT', message: 'Invalid date' };
      }

      const endDate = new Date(startDate.getTime() + durationHours * 3600 * 1000);

      await createReservation(selectedChargerId, startDate.toISOString(), endDate.toISOString());
      setSuccessMsg(t.successCreated);
      await loadData();
    } catch (err: any) {
      if (err.errorCode === 'CHARGER_ALREADY_RESERVED') {
        setErrorMsg(t.errorConflict);
      } else if (err.errorCode === 'START_TIME_IN_PAST') {
        setErrorMsg(t.errorPast);
      } else if (err.errorCode === 'INVALID_DURATION') {
        setErrorMsg(t.errorDuration);
      } else if (err.errorCode === 'UNAUTHORIZED') {
        setErrorMsg(t.errorUnauthorized);
        onLoginPrompt();
      } else {
        setErrorMsg(err.message || t.errorGeneric);
      }
    } finally {
      setCreating(false);
    }
  };

  const handleCancel = async (id: number) => {
    if (!currentUser) {
      onLoginPrompt();
      return;
    }

    setCancellingId(id);
    setErrorMsg('');
    setSuccessMsg('');
    try {
      await cancelReservation(id);
      setSuccessMsg(t.successCancelled);
      await loadData();
    } catch (err: any) {
      if (err.errorCode === 'UNAUTHORIZED' || err.statusCode === 401) {
        onLoginPrompt();
      } else {
        setErrorMsg(err.message || t.errorGeneric);
      }
    } finally {
      setCancellingId(null);
    }
  };

  return (
    <div className="reservations-view">
      <section className="section-card">
        <div className="section-header">
          <h2>
            <PlusCircle className="icon-inline" /> {t.reservationsTitle}
          </h2>
          <p>{t.reservationsSubtitle}</p>
        </div>

        {errorMsg && (
          <div className="alert error">
            <AlertCircle size={18} /> {errorMsg}
          </div>
        )}
        {successMsg && (
          <div className="alert success">
            <CheckCircle2 size={18} /> {successMsg}
          </div>
        )}

        <form onSubmit={handleCreate} className="reservation-form">
          <div className="form-row">
            <div className="form-group">
              <label htmlFor="charger-select">{t.selectCharger}</label>
              <select
                id="charger-select"
                value={selectedChargerId}
                onChange={(e) => setSelectedChargerId(Number(e.target.value))}
              >
                {chargers.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name} ({c.location} - {c.power_kw} kW)
                  </option>
                ))}
              </select>
            </div>

            <div className="form-group">
              <label htmlFor="start-time-input">{t.startTime}</label>
              <input
                id="start-time-input"
                type="datetime-local"
                value={startsAt}
                onChange={(e) => setStartsAt(e.target.value)}
                required
              />
            </div>

            <div className="form-group">
              <label htmlFor="duration-input">{t.duration}</label>
              <select
                id="duration-input"
                value={durationHours}
                onChange={(e) => setDurationHours(Number(e.target.value))}
              >
                {[1, 2, 3, 4, 5, 6].map((h) => (
                  <option key={h} value={h}>
                    {formatHoursLabel(h, lang)}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <button type="submit" className="btn-primary" disabled={creating}>
            <Calendar size={16} /> {creating ? t.creating : t.createReservation}
          </button>
        </form>
      </section>

      <section className="section-card">
        <div className="section-header">
          <h2>
            <Clock className="icon-inline" /> {t.activeReservations}
          </h2>
        </div>

        {loading ? (
          <p className="loading">Loading reservations...</p>
        ) : reservations.length === 0 ? (
          <p className="no-data">{t.noReservations}</p>
        ) : (
          <div className="table-responsive">
            <table className="data-table">
              <thead>
                <tr>
                  <th>{t.charger}</th>
                  <th>{t.location}</th>
                  <th>{t.timeRange}</th>
                  <th>{t.actions}</th>
                </tr>
              </thead>
              <tbody>
                {reservations.map((res) => {
                  const isPast = new Date(res.startsAt).getTime() < Date.now();
                  return (
                    <tr key={res.id}>
                      <td>
                        <strong>{res.chargerName || `Charger #${res.chargerId}`}</strong>
                      </td>
                      <td>
                        <MapPin size={14} className="icon-inline" /> {res.chargerLocation || '-'}
                      </td>
                      <td>
                        <div>{res.startsAt}</div>
                        <small>({formatUtcToLocal(res.startsAt)} {'->'} {formatUtcToLocal(res.endsAt)})</small>
                      </td>
                      <td>
                        {currentUser && res.isOwnedByCurrentUser ? (
                          <button
                            className="btn-danger-sm"
                            onClick={() => handleCancel(res.id)}
                            disabled={cancellingId === res.id || isPast}
                            title={isPast ? 'Cannot cancel past reservations' : 'Cancel reservation'}
                          >
                            <Trash2 size={14} /> {cancellingId === res.id ? t.cancelling : t.cancel}
                          </button>
                        ) : (
                          <span className="text-muted">{t.notYourReservation}</span>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
};
