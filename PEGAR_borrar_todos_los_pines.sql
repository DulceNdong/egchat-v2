UPDATE users SET pin_hash = NULL WHERE pin_hash IS NOT NULL;
