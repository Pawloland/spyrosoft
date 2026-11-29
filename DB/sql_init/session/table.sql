CREATE TABLE user_session (
    id SERIAL PRIMARY KEY,
    user_id INT NOT NULL REFERENCES app_user(id) ON DELETE CASCADE,
    session_token VARCHAR(80) NOT NULL UNIQUE,
    expiration_date TIMESTAMPTZ NOT NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX idx_user_session_token ON user_session (session_token);
CREATE INDEX idx_user_session_expiry ON user_session (expiration_date);
