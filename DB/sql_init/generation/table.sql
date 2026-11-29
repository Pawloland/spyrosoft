CREATE TABLE generation_interval (
    id SERIAL PRIMARY KEY,
    from_time TIMESTAMPTZ NOT NULL,
    to_time TIMESTAMPTZ NOT NULL,
    biomass NUMERIC(5, 2) NOT NULL DEFAULT 0,
    coal NUMERIC(5, 2) NOT NULL DEFAULT 0,
    imports NUMERIC(5, 2) NOT NULL DEFAULT 0,
    gas NUMERIC(5, 2) NOT NULL DEFAULT 0,
    nuclear NUMERIC(5, 2) NOT NULL DEFAULT 0,
    other NUMERIC(5, 2) NOT NULL DEFAULT 0,
    hydro NUMERIC(5, 2) NOT NULL DEFAULT 0,
    solar NUMERIC(5, 2) NOT NULL DEFAULT 0,
    wind NUMERIC(5, 2) NOT NULL DEFAULT 0,
    clean_perc NUMERIC(5, 2) NOT NULL DEFAULT 0,
    is_actual BOOLEAN NOT NULL DEFAULT false,
    created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT uq_generation_interval UNIQUE (from_time, to_time)
);

CREATE INDEX idx_generation_interval_time ON generation_interval (from_time, to_time);

CREATE TABLE generation_prediction_history (
    id SERIAL PRIMARY KEY,
    from_time TIMESTAMPTZ NOT NULL,
    to_time TIMESTAMPTZ NOT NULL,
    clean_perc NUMERIC(5, 2) NOT NULL,
    generation_mix JSONB NOT NULL,
    is_actual BOOLEAN NOT NULL DEFAULT false,
    recorded_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX idx_generation_history_slot ON generation_prediction_history (from_time, recorded_at);
