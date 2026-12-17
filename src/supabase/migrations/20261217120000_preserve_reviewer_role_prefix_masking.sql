-- ============================================================================
-- Migration #29: Preserve Vietnamese Role Prefixes in mask_reviewer_display_name
-- Updates public.mask_reviewer_display_name() in place so two-word Vietnamese
-- role prefixes ("Phụ huynh", "Học viên", "Học sinh", "Người học") keep
-- normalized casing before masking subsequent personal name tokens without
-- altering genuine personal names like "Học Văn An".
-- Reflected dynamically by public.public_tutor_reviews without altering the view.
-- ============================================================================

create or replace function public.mask_reviewer_display_name(p_display_name text)
returns text
language plpgsql
immutable
set search_path = ''
as $$
declare
  v_clean text;
  v_parts text[];
  v_len integer;
  v_prefix text;
  v_out text;
  v_start integer := 2;
  i integer;
begin
  v_clean := btrim(regexp_replace(coalesce(p_display_name, ''), '\s+', ' ', 'g'));
  if v_clean = '' then
    return 'Người học';
  end if;

  v_parts := regexp_split_to_array(v_clean, ' ');
  v_len := coalesce(array_length(v_parts, 1), 0);
  if v_len = 0 then
    return 'Người học';
  end if;
  if v_len = 1 then
    return left(v_parts[1], 1) || '***';
  end if;

  v_prefix := case lower(v_parts[1]) || ' ' || lower(v_parts[2])
    when 'phụ huynh' then 'Phụ huynh'
    when 'học viên' then 'Học viên'
    when 'học sinh' then 'Học sinh'
    when 'người học' then 'Người học'
    else null
  end;

  if v_prefix is not null then
    v_out := v_prefix;
    v_start := 3;
  else
    v_out := v_parts[1];
    v_start := 2;
  end if;

  for i in v_start..v_len loop
    v_out := v_out || ' ' || left(v_parts[i], 1) || '***';
  end loop;
  return v_out;
end;
$$;

revoke all on function public.mask_reviewer_display_name(text) from public;
grant execute on function public.mask_reviewer_display_name(text) to anon, authenticated, service_role;
