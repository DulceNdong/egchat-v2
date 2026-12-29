-- MATRICULAS ESCOLARES - 1c: FUNCION decrement_school_seat
-- Pegar despues de que las tablas existan (archivo 1b).

CREATE OR REPLACE FUNCTION public.decrement_school_seat(p_course_id uuid)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
BEGIN
  UPDATE public.school_courses
     SET available_seats = GREATEST(0, available_seats - 1)
   WHERE id = p_course_id;
END;
$$;

SELECT proname, prosecdef
  FROM pg_proc
 WHERE proname = 'decrement_school_seat';
