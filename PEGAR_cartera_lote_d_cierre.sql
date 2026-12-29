SELECT
  (SELECT count(*) FROM public.wallets w
     LEFT JOIN public.ledger_accounts a
       ON a.user_id = w.user_id AND a.is_wallet AND a.currency = w.currency
    WHERE w.balance <> coalesce(public.ledger_account_balance(a.id), 0))          AS monederos_desfasados,
  (SELECT count(*) FROM public.ledger_journals WHERE operation = 'apertura')       AS aperturas_lote_d,
  (SELECT coalesce(sum(e.amount), 0)
     FROM public.ledger_entries e
     JOIN public.ledger_journals j ON j.id = e.journal_id
     JOIN public.ledger_accounts a ON a.id = e.account_id
    WHERE j.operation = 'saldo_inicial'
      AND a.code = 'SYS-CASH'
      AND e.entry_type = 'debit')                                                  AS obsequios_contra_caja,
  (SELECT coalesce(public.ledger_account_balance(id), 0)
     FROM public.ledger_accounts WHERE code = 'SYS-CASH')                           AS caja,
  (SELECT coalesce(public.ledger_account_balance(id), 0)
     FROM public.ledger_accounts WHERE code = 'SYS-DISCREPANCY')                    AS discrepancia,
  (SELECT coalesce(public.ledger_account_balance(id), 0)
     FROM public.ledger_accounts WHERE code = 'SYS-FEES')                           AS comisiones,
  (SELECT coalesce(public.ledger_account_balance(id), 0)
     FROM public.ledger_accounts WHERE code = 'SYS-SUSPENSE')                       AS puente,
  (SELECT coalesce(sum(balance), 0) FROM public.wallets)                            AS saldo_clientes;
