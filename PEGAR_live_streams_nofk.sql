-- Quitar la FK de host_id — el API ya valida el token, no hace falta doble control
alter table public.live_streams
  drop constraint if exists live_streams_host_id_fkey;

-- Verificar que ya no hay FK en live_streams
select constraint_name, constraint_type
from information_schema.table_constraints
where table_schema = 'public'
  and table_name = 'live_streams';
