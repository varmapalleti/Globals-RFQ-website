ALTER TABLE refresh_tokens
    ADD COLUMN active_role VARCHAR(50) NULL AFTER user_id;
