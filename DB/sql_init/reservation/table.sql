CREATE TABLE reservation (
    id SERIAL PRIMARY KEY,
    charger_id INTEGER NOT NULL REFERENCES charger (id),
    user_id INTEGER NOT NULL REFERENCES app_user (id) ON DELETE CASCADE,
    starts_at TIMESTAMPTZ NOT NULL,
    ends_at TIMESTAMPTZ NOT NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT reservation_duration_check CHECK (
        ends_at > starts_at
        AND ends_at - starts_at >= INTERVAL '1 hour'
        AND ends_at - starts_at <= INTERVAL '6 hours'
    ),
    CONSTRAINT reservation_no_overlap EXCLUDE USING gist (
        charger_id WITH =,
        tstzrange(starts_at, ends_at, '[)') WITH &&
    )
);

CREATE INDEX reservation_charger_starts_at_idx
    ON reservation (charger_id, starts_at);
CREATE INDEX reservation_user_id_idx
    ON reservation (user_id);
