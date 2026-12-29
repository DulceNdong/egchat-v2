-- EGPay - Lote D (v3): los obsequios de bienvenida no salieron de caja.
--
-- El alta de pruebas abonaba 5.000 XAF con la contrapartida en SYS-CASH, como si
-- un cliente hubiera ingresado ese dinero. No lo ingreso nadie: lo pone la casa.
-- Ya se corrigio el codigo para que los proximos vayan contra SYS-DISCREPANCY;
-- esto reclasifica de una vez los que quedaron contra caja.
--
-- POSTURA: pegar esto DESPUES de desplegar el codigo. Si se pega antes, cualquier
-- alta que ocurra en medio vuelve a cargar el obsequio a caja; esta version lo
-- tolera (solo mueve lo pendiente y se puede repetir), pero no hay razon.
--
-- Un solo asiento agregado por pasada, no uno por usuario: el libro conserva
-- cada obsequio original (nada se borra ni se reescribe). Se descuenta lo ya
-- reclasificado, asi que repetirlo no duplica nada y volver a pegarlo tras un
-- alta nueva solo mueve el incremento.

do $lote_d_v3$
declare
  debitado     numeric;
  ya_movido    numeric;
  v_total      numeric;
  r            jsonb;
  caja_antes   numeric;
  disc_antes   numeric;
  caja_despues numeric;
  disc_despues numeric;
begin
  select coalesce(public.ledger_account_balance(id), 0) into caja_antes
    from public.ledger_accounts where code = 'SYS-CASH';
  select coalesce(public.ledger_account_balance(id), 0) into disc_antes
    from public.ledger_accounts where code = 'SYS-DISCREPANCY';

  select coalesce(sum(e.amount), 0) into debitado
    from public.ledger_entries e
    join public.ledger_journals j on j.id = e.journal_id
    join public.ledger_accounts a on a.id = e.account_id
   where j.operation = 'saldo_inicial'
     and j.status = 'posted'
     and a.code = 'SYS-CASH'
     and e.entry_type = 'debit';

  select coalesce(sum(e.amount), 0) into ya_movido
    from public.ledger_entries e
    join public.ledger_journals j on j.id = e.journal_id
    join public.ledger_accounts a on a.id = e.account_id
   where j.reference = 'LOTE-D-V3'
     and j.status = 'posted'
     and a.code = 'SYS-CASH'
     and e.entry_type = 'credit';

  v_total := debitado - ya_movido;

  if v_total <= 0 then
    raise notice 'LOTE D v3 | nada pendiente: obsequios contra caja=%, ya reclasificado=%', debitado, ya_movido;
    return;
  end if;

  r := public.ledger_post(
    null,
    'reclasificacion',
    'RECLASIF-SALDO-INICIAL-CASH-' || to_char(v_total, 'FM9999999990.00'),
    'Los obsequios de bienvenida de pruebas no salieron de caja: ' || to_char(v_total, 'FM9999999990.00')
      || ' XAF se reclasifican a diferencia (Lote D v3)',
    jsonb_build_array(
      jsonb_build_object('account', 'SYS-DISCREPANCY', 'entry_type', 'debit',  'amount', v_total),
      jsonb_build_object('account', 'SYS-CASH',        'entry_type', 'credit', 'amount', v_total)
    ),
    'LOTE-D-V3'
  );

  if coalesce(r->>'status', '') <> 'posted' then
    raise exception 'LOTE D v3 abortado: el asiento quedo en estado % en vez de posted',
      coalesce(r->>'status', 'sin respuesta');
  end if;

  select coalesce(public.ledger_account_balance(id), 0) into caja_despues
    from public.ledger_accounts where code = 'SYS-CASH';
  select coalesce(public.ledger_account_balance(id), 0) into disc_despues
    from public.ledger_accounts where code = 'SYS-DISCREPANCY';

  raise notice 'LOTE D v3 | movido=% | ya_estaba=% | caja % -> % | discrepancia % -> %',
    v_total, coalesce((r->>'already_posted')::boolean, false),
    caja_antes, caja_despues, disc_antes, disc_despues;
end
$lote_d_v3$;
