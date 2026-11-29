-- ----------------------------
-- Event structure for delete_expired_sessions (runs every hour)
-- ----------------------------
DO $$
BEGIN
    IF EXISTS (SELECT 1 FROM cron.job WHERE jobname = 'delete_expired_sessions') THEN
        PERFORM cron.unschedule(jobid) FROM cron.job WHERE jobname = 'delete_expired_sessions';
    END IF;
END $$;

SELECT cron.schedule(
    'delete_expired_sessions',
    '0 * * * *',
    $$
        DELETE FROM user_session
        WHERE expiration_date < NOW();
    $$
);
