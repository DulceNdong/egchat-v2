-- La ficha del grupo pide el rol de cada participante y `participacionEnChat`
-- lee esa columna: como la tabla nacio sin ella, el select fallaba, el servidor
-- concluia que no participabas y respondia 403 a cualquier miembro de un grupo
-- normal ("No se pudo cargar la info del grupo"). El creador sigue siendo admin
-- por chats.created_by; el resto entra como 'member' hasta que se le asigne rol.
ALTER TABLE public.chat_participants
  ADD COLUMN IF NOT EXISTS role text NOT NULL DEFAULT 'member';
