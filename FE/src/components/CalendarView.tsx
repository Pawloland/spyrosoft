import React, { useEffect, useState } from 'react';
import type { Charger, Reservation } from '../api.js';
import { fetchChargers, fetchReservations, formatUtcToLocal } from '../api.js';
import type { Language } from '../i18n.js';
import { translations } from '../i18n.js';
import { Calendar as CalendarIcon, MapPin, Clock } from 'lucide-react';

interface CalendarViewProps {
  lang: Language;
}

export const CalendarView: React.FC<CalendarViewProps> = ({ lang }) => {
  const t = translations[lang];

  const [chargers, setChargers] = useState<Charger[]>([]);
  const [reservations, setReservations] = useState<Reservation[]>([]);
  const [loading, setLoading] = useState(true);

  const [selectedDate, setSelectedDate] = useState<string>(
    new Date().toISOString().slice(0, 10)
  );

  useEffect(() => {
    Promise.all([fetchChargers(), fetchReservations()])
      .then(([chData, resData]) => {
        setChargers(chData);
        setReservations(resData);
        setLoading(false);
      })
      .catch((err) => {
        console.error(err);
        setLoading(false);
      });
  }, []);

  const filteredReservations = reservations.filter((res) => {
    const resDay = res.startsAt.slice(0, 10);
    const resEndDay = res.endsAt.slice(0, 10);
    return resDay === selectedDate || resEndDay === selectedDate;
  });

  return (
    <div className="calendar-view">
      <section className="section-card">
        <div className="section-header">
          <h2>
            <CalendarIcon className="icon-inline" /> {t.calendarTitle}
          </h2>
          <p>{t.calendarSubtitle}</p>
        </div>

        <div className="calendar-controls">
          <label htmlFor="date-filter">Select Date:</label>
          <input
            id="date-filter"
            type="date"
            value={selectedDate}
            onChange={(e) => setSelectedDate(e.target.value)}
          />
        </div>

        {loading ? (
          <p className="loading">Loading calendar...</p>
        ) : (
          <div className="calendar-grid-container">
            {chargers.map((charger) => {
              const chargerBookings = filteredReservations.filter(
                (r) => r.chargerId === charger.id
              );

              return (
                <div key={charger.id} className="charger-schedule-card">
                  <div className="charger-schedule-header">
                    <h3>{charger.name}</h3>
                    <span className="location-tag">
                      <MapPin size={12} /> {charger.location} ({charger.power_kw} kW)
                    </span>
                  </div>

                  <div className="schedule-slots">
                    {chargerBookings.length === 0 ? (
                      <p className="no-bookings">{t.noBookingsForDay}</p>
                    ) : (
                      chargerBookings.map((booking) => (
                        <div key={booking.id} className="booking-slot-badge">
                          <Clock size={14} className="icon-inline" />
                          <span>
                            {booking.startsAt.slice(11, 16)} - {booking.endsAt.slice(11, 16)} UTC
                          </span>
                          <small>({formatUtcToLocal(booking.startsAt).slice(11)} {'->'} {formatUtcToLocal(booking.endsAt).slice(11)})</small>
                        </div>
                      ))
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>
    </div>
  );
};
