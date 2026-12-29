CREATE TABLE IF NOT EXISTS users_pin_hash_respaldo_20261110 AS
SELECT id, pin_hash FROM users WHERE pin_hash IS NOT NULL;
