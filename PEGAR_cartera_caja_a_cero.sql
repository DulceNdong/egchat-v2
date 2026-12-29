-- EGPay - Lote D (v4): dejar la caja en lo que un extracto pueda respaldar.
--
-- Criterio de Lote D: la caja solo es caja si hay dinero detras. En sandbox no
-- lo hay: las recargas son simuladas y los obsequios los pone la casa. El saldo
-- neto de SYS-CASH es, por tanto, una afirmacion de efectivo sin respaldo.
--
-- Este asiento lo traslada a SYS-DISCREPANCY (debe diferencia / haber caja) y
-- deja la caja en 0. No toca un solo monedero: saldo_clientes queda igual.
-- Si algun dia SYS-CASH esta en negativo, hace el asiento espejo, para que la
-- caja termine en 0 en cualquier caso.
--
-- Idempotente: si la caja ya esta en 0 no hace nada; y la clave lleva la fecha
-- y el importe, asi que repetirlo el mismo dia no duplica asientos.

do $caja_cero$
declare
  caja      numeric;
  disc      numeric;
  r         jsonb;
  antes     jsonb;
  movidos   int;
  rotos     int;
begin
  select coalesce(public.ledger_account_balance(id), 0) into caja
    from public.ledger_accounts where code = 'SYS-CASH';

  if caja = 0 then
    raise notice 'CAJA A CERO | la caja ya esta en 0: nada que mover';
    return;
  end if;

  select coalesce(public.ledger_account_balance(id), 0) into disc
    from public.ledger_accounts where code = 'SYS-DISCREPANCY';

  select jsonb_agg(jsonb_build_object('u', user_id, 'c', currency, 'b', balance)) into antes
    from public.wallets;

  if caja > 0 then
    r := public.ledger_post(
      null,
      'normalizacion',
      'CAJA-A-CERO-' || to_char(now(), 'YYYYMMDD') || '-' || to_char(caja, 'FM9999999990.00'),
      'La caja no la respalda ningun extracto: se traslada a diferencia (Lote D v4)',
      jsonb_build_array(
        jsonb_build_object('account', 'SYS-DISCREPANCY', 'entry_type', 'debit',  'amount', caja),
        jsonb_build_object('account', 'SYS-CASH',        'entry_type', 'credit', 'amount', caja)
      ),
      'LOTE-D-V4'
    );
  else
    r := public.ledger_post(
      null,
      'normalizacion',
      'CAJA-A-CERO-' || to_char(now(), 'YYYYMMDD') || '-' || to_char(-caja, 'FM9999999990.00'),
      'La caja estaba en negativo sin respaldo: se traslada a diferencia (Lote D v4)',
      jsonb_build_array(
        jsonb_build_object('account', 'SYS-CASH',        'entry_type', 'debit',  'amount', -caja),
        jsonb_build_object('account', 'SYS-DISCREPANCY', 'entry_type', 'credit', 'amount', -caja)
      ),
      'LOTE-D-V4'
    );
  end if;

  if coalesce(r->>'status', '') <> 'posted' then
    raise exception 'CAJA A CERO abortado: el asiento quedo en estado % en vez de posted',
      coalesce(r->>'status', 'sin respuesta');
  end if;

  select count(*) into movidos
    from public.wallets w
    join lateral (
      select (el->>'b')::numeric as balance
        from jsonb_array_elements(antes) el
       where (el->>'u')::uuid = w.user_id and el->>'c' = w.currency
    ) a on true
   where w.balance is distinct from a.balance;

  if movidos > 0 then
    raise exception 'CAJA A CERO abortado: % monederos cambiaron de saldo. El asiento no entra.', movidos;
  end if;

  select (v->>'rotos')::int into rotos from public.ledger_verify_chain() v;
  if rotos > 0 then
    raise exception 'CAJA A CERO abortado: la cadena de hashes tiene % roturas', rotos;
  end if;

  raise notice 'CAJA A CERO | movido=% | caja % -> % | discrepancia % -> % | monederos_movidos=%',
    abs(caja),
    caja,
    (select coalesce(public.ledger_account_balance(id), 0) from public.ledger_accounts where code = 'SYS-CASH'),
    disc,
    (select coalesce(public.ledger_account_balance(id), 0) from public.ledger_accounts where code = 'SYS-DISCREPANCY'),
    movidos;
end
$caja_cero$;
