SELECT j.operation,
       e.entry_type,
       count(*)        AS asientos,
       sum(e.amount)   AS importe
FROM public.ledger_entries e
JOIN public.ledger_journals j ON j.id = e.journal_id
JOIN public.ledger_accounts a ON a.id = e.account_id
WHERE a.code = 'SYS-CASH'
  AND j.status = 'posted'
GROUP BY j.operation, e.entry_type
ORDER BY e.entry_type, importe DESC;
