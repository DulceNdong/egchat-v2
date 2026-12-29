-- ════════════════════════════════════════════════════════════════════
-- FIX: ledger_wallet_account — versión antigua genera códigos > varchar(40)
-- Síntoma: toda operación de dinero de usuarios SIN cuenta wallet falla con
--   "value too long for type character varying(40)" (LEDGER_REJECTED):
--   recargas, saldo de bienvenida y suscripciones EG Música.
-- Causa: la función desplegada crea el código con el UUID completo
--   ('USR-CASH-' || uuid = 45 chars). La versión del lote B usa solo los
--   8 primeros caracteres ('USR-CASH-' || left(uuid,8) = 17 chars), igual
--   que el API, y ambas rutas caen en la misma cuenta.
-- Pegar TODO en: https://supabase.com/dashboard/project/fqfxtjnfhvpggssbymdn/sql/new
-- ════════════════════════════════════════════════════════════════════

create or replace function public.ledger_wallet_account(p_user_id uuid, p_currency text default 'XAF')
returns uuid language plpgsql security definer set search_path = public, pg_temp as $$
declare acc uuid;
begin
  if p_user_id is null then raise exception 'ledger_wallet_account necesita un usuario'; end if;
  select id into acc from public.ledger_accounts
   where is_wallet and user_id = p_user_id and currency = p_currency;
  if acc is null then
    insert into public.ledger_accounts (user_id, code, name, account_type, currency, is_system, is_wallet, is_active)
    values (p_user_id, 'USR-CASH-' || left(p_user_id::text, 8),
            'Saldo de cliente', 'liability', p_currency, false, true, true)
    returning id into acc;
  end if;
  return acc;
end $$;

-- Verificación: debe decir OK
select case when prosrc like '%left(p_user_id::text, 8)%'
            then 'OK: ledger_wallet_account actualizada (código corto)'
            else 'ERROR: sigue la versión antigua' end as resultado
from pg_proc where proname = 'ledger_wallet_account';
