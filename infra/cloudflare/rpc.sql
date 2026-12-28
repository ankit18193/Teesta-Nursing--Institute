-- Private app tables stay outside the exposed schema. The function runs as
-- teesta_worker with a pinned search path and accepts no raw SQL.
create or replace function public.teesta_op(payload jsonb) returns jsonb
language plpgsql security definer set search_path = pg_catalog, pg_temp
as $$
declare
  operation text := payload->>'op';
  model text := payload->>'model';
  criteria jsonb := coalesce(payload->'where','{}'::jsonb);
  values_in jsonb := payload->'data';
  result jsonb;
  predicate text := 'to_jsonb(t) @> $1';
  ordering text := 'id desc';
  columns_sql text;
  assignments text;
  query_text text;
  needle text;
  credential text := current_setting('request.headers',true)::jsonb->>'x-teesta-auth';
begin
  if credential is null or length(credential)<>64 or not exists(
    select 1 from teesta.gateway where digest = extensions.digest(credential,'sha256')
  ) then
    raise insufficient_privilege using message='Unauthorized';
  end if;
  if operation='compare' then
    return to_jsonb(extensions.crypt(payload->>'password',payload->>'hash')=payload->>'hash');
  elsif operation='hash' then
    return to_jsonb(extensions.crypt(payload->>'password',extensions.gen_salt('bf',12)));
  elsif operation='convert' then
    with claimed as (
      update teesta."Inquiry" set "convertedAt"=now()
      where id=(criteria->>'id')::int and "convertedAt" is null
      returning name,phone,email,message,course
    )
    insert into teesta."Lead" as t(name,phone,email,message,course)
    select name,phone,email,message,course from claimed returning to_jsonb(t) into result;
    return result;
  end if;
  if model is null or model not in ('Admin','Inquiry','Lead','Application','Contact','Course','Download','Gallery','News','Notice','Testimonial') then
    raise invalid_parameter_value;
  end if;
  if criteria ? 'OR' then
    if model not in ('Lead','Inquiry') then raise invalid_parameter_value; end if;
    needle := '%' || (criteria#>>'{OR,0,name,contains}') || '%';
    criteria := criteria - 'OR';
    predicate := predicate || format(' and (t.name ilike $2 or t.phone ilike $2 or t.%I ilike $2)',
      case when model='Lead' then 'course' else 'email' end);
  end if;
  if operation='count' then
    execute format('select to_jsonb(count(*)) from teesta.%I t where %s',model,predicate)
      into result using criteria,needle;
  elsif operation='list' then
    if payload->>'byDate'='true' then ordering := '"createdAt" desc,id desc'; end if;
    query_text := format('select coalesce(jsonb_agg(entries),''[]''::jsonb) from
        (select * from teesta.%I t where %s order by %s limit $3 offset $4) entries',model,predicate,ordering);
    execute query_text into result using criteria,needle,(payload->>'take')::integer,coalesce((payload->>'skip')::integer,0);
  elsif operation='delete' and criteria ? 'id' then
    execute format('delete from teesta.%I t where id=$3 and %s returning to_jsonb(t)',model,predicate)
      into result using criteria,needle,(criteria->>'id')::int;
  elsif operation in ('insert','upsert','update') then
    if values_in ? 'id' or values_in ? 'createdAt' then raise invalid_parameter_value; end if;
    if model='Admin' and values_in ? 'sessionVersion' then
      values_in := values_in || '{"sessionVersion":0}'::jsonb;
    end if;
    select string_agg(format('%I',k),','),string_agg(
      case when k='sessionVersion' and model='Admin' then '"sessionVersion"=t."sessionVersion"+1'
      else format('%I=v.%I',k,k) end, ',')
      into columns_sql,assignments from jsonb_object_keys(values_in) as keys(k);
    if operation='update' and criteria ? 'id' then
      query_text := format('update teesta.%I as t set %s from jsonb_populate_record(null::teesta.%I,$3) v
        where t.id=$4 and %s returning to_jsonb(t)', model,assignments,model,predicate);
      execute query_text into result using criteria,needle,values_in,(criteria->>'id')::int;
    elsif operation='insert' or (operation='upsert' and model='Contact') then
      query_text := format('insert into teesta.%I as t (%s) select %s from jsonb_populate_record(null::teesta.%I,$1)',
        model,columns_sql,columns_sql,model);
      if operation='upsert' then
        query_text := query_text || ' on conflict(id) do update set address=excluded.address,phone=excluded.phone,email=excluded.email';
      end if;
      execute query_text || ' returning to_jsonb(t)' into result using values_in;
    else raise invalid_parameter_value;
    end if;
  else raise invalid_parameter_value;
  end if;
  return result;
end;
$$;
revoke all on function public.teesta_op(jsonb) from public, anon, authenticated, service_role;
grant execute on function public.teesta_op(jsonb) to anon;
