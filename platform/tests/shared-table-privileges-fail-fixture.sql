-- Synthetic dependency, unchanged Akatsuki R017 function at 902a6670676db8ae1cad282cb81f1ad83373038c.
create or replace function akatsuki_fail(p_code text, p_name text, p_msg text)
returns void language plpgsql as $$
begin
  raise exception using errcode = p_code, message = 'akatsuki ' || p_code || ': ' || p_msg, hint = p_name;
end $$;
