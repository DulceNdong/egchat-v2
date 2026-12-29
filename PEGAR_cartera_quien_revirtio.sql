SELECT
  j.id          AS reversion_id,
  j.created_at  AS reversion_cuando,
  j.created_by  AS reversion_por,
  j.concept     AS reversion_concepto,
  o.id          AS original_id,
  o.operation   AS original_operacion,
  o.user_id     AS original_usuario,
  o.concept     AS original_concepto,
  o.created_at  AS original_cuando,
  (SELECT jsonb_agg(jsonb_build_object('cuenta', coalesce(a.code, 'monedero ' || a.user_id),
                                       'tipo', e.entry_type,
                                       'importe', e.amount)
                    order by e.line_no)
     FROM public.ledger_entries e
     JOIN public.ledger_accounts a ON a.id = e.account_id
    WHERE e.journal_id = o.id)                                           AS original_lineas,
  (SELECT coalesce(public.ledger_account_balance(id), 0)
     FROM public.ledger_accounts WHERE code = 'SYS-CASH')                AS caja,
  (SELECT coalesce(public.ledger_account_balance(id), 0)
     FROM public.ledger_accounts WHERE code = 'SYS-DISCREPANCY')         AS discrepancia,
  (SELECT coalesce(sum(balance), 0) FROM public.wallets)                 AS saldo_clientes,
  (SELECT count(*)
     FROM public.wallets w
     LEFT JOIN public.ledger_accounts a
       ON a.user_id = w.user_id AND a.is_wallet AND a.currency = w.currency
    WHERE w.balance <> coalesce(public.ledger_account_balance(a.id), 0)) AS monederos_desfasados
FROM public.ledger_journals j
JOIN public.ledger_journals o ON o.id = j.reversal_of
WHERE j.operation = 'reversion'
ORDER BY j.created_at DESC
LIMIT 1;
