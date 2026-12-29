SELECT
  count(*)                                        AS usuarios_total,
  count(pin_hash)                                 AS con_pin,
  count(*) - count(pin_hash)                      AS sin_pin
FROM users;
