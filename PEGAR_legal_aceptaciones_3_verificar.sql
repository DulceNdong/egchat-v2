SELECT document_id, version, language, count(*) AS aceptaciones
FROM public.legal_acceptances
GROUP BY document_id, version, language
ORDER BY document_id, version, language;
