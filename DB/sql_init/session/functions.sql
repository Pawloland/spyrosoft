-- ----------------------------
-- Function for creating a new session
-- ----------------------------
DROP FUNCTION IF EXISTS create_session;
CREATE OR REPLACE FUNCTION create_session(
    p_user_id INT,
    p_days INT,
    p_hours INT,
    p_minutes INT,
    p_timezone TEXT,
    OUT session_token VARCHAR(80),
    OUT expiration_date TIMESTAMP WITHOUT TIME ZONE
) AS $$
DECLARE
    v_expiration_date TIMESTAMP WITH TIME ZONE := NOW() AT TIME ZONE 'UTC'
        + (INTERVAL '1 day' * COALESCE(p_days, 0))
        + (INTERVAL '1 hour' * COALESCE(p_hours, 0))
        + (INTERVAL '1 minute' * COALESCE(p_minutes, 0));
BEGIN
    session_token := gen_random_uuid()::text;

    INSERT INTO user_session (user_id, session_token, expiration_date)
    VALUES (p_user_id, session_token, v_expiration_date);

    expiration_date := v_expiration_date AT TIME ZONE COALESCE(p_timezone, 'UTC');
END;
$$ LANGUAGE plpgsql;


-- ----------------------------
-- Function for checking if a session exists, removing if expired, or prolonging if valid
-- ----------------------------
DROP FUNCTION IF EXISTS check_session;
CREATE OR REPLACE FUNCTION check_session(
    p_session_token VARCHAR(80),
    p_days INT,
    p_hours INT,
    p_minutes INT,
    p_timezone TEXT,
    OUT is_valid BOOLEAN,
    OUT user_id INT,
    OUT expiration_date TIMESTAMP WITHOUT TIME ZONE
) AS $$
DECLARE
    v_expiration_date TIMESTAMP WITH TIME ZONE := NOW() AT TIME ZONE 'UTC'
        + (INTERVAL '1 day' * COALESCE(p_days, 0))
        + (INTERVAL '1 hour' * COALESCE(p_hours, 0))
        + (INTERVAL '1 minute' * COALESCE(p_minutes, 0));
    v_session_row RECORD;
BEGIN
    is_valid := FALSE;
    user_id := NULL;
    expiration_date := NULL;

    SELECT id, user_session.user_id, user_session.expiration_date
    INTO v_session_row
    FROM user_session
    WHERE user_session.session_token = p_session_token
    FOR UPDATE;

    IF NOT FOUND THEN
        RETURN;
    END IF;

    IF v_session_row.expiration_date <= NOW() THEN
        DELETE FROM user_session WHERE id = v_session_row.id;
        RETURN;
    ELSE
        UPDATE user_session
        SET expiration_date = v_expiration_date
        WHERE id = v_session_row.id;

        is_valid := TRUE;
        user_id := v_session_row.user_id;
        expiration_date := v_expiration_date AT TIME ZONE COALESCE(p_timezone, 'UTC');
    END IF;
END;
$$ LANGUAGE plpgsql;


-- ----------------------------
-- Function for deleting a session
-- ----------------------------
DROP FUNCTION IF EXISTS delete_session;
CREATE OR REPLACE FUNCTION delete_session(
    p_session_token VARCHAR(80)
)
RETURNS BOOLEAN AS $$
DECLARE
    v_rows_deleted INT;
BEGIN
    DELETE FROM user_session
    WHERE session_token = p_session_token;

    GET DIAGNOSTICS v_rows_deleted = ROW_COUNT;
    RETURN v_rows_deleted > 0;
END;
$$ LANGUAGE plpgsql;
