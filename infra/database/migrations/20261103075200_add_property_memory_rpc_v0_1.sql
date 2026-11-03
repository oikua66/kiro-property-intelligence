create or replace function public.m3_create_property(
  p_schema_version text,
  p_record jsonb,
  p_sources jsonb default '[]'::jsonb,
  p_conflicts jsonb default '[]'::jsonb,
  p_reason text default 'initial_create'
)
returns uuid
language plpgsql
security definer
set search_path = public
as $$
declare
  v_property_id uuid;
  v_source jsonb;
  v_conflict jsonb;
begin
  insert into public.properties(schema_version, current_record)
  values (p_schema_version, p_record)
  returning id into v_property_id;

  insert into public.property_snapshots(property_id, schema_version, record, reason)
  values (v_property_id, p_schema_version, p_record, p_reason);

  insert into public.property_events(property_id, event_type, payload)
  values (v_property_id, 'property.created', jsonb_build_object('schema_version', p_schema_version));

  for v_source in select value from jsonb_array_elements(coalesce(p_sources, '[]'::jsonb)) loop
    insert into public.property_sources(
      property_id, source_type, source_url, external_id, source_name, raw_payload, retrieved_at
    ) values (
      v_property_id,
      coalesce(v_source->>'sourceType', 'unknown'),
      v_source->>'sourceUrl',
      v_source->>'externalId',
      v_source->>'sourceName',
      v_source->'rawPayload',
      coalesce((v_source->>'retrievedAt')::timestamptz, now())
    );
  end loop;

  for v_conflict in select value from jsonb_array_elements(coalesce(p_conflicts, '[]'::jsonb)) loop
    insert into public.property_conflicts(property_id, field_path, claims)
    values (
      v_property_id,
      v_conflict->>'fieldPath',
      coalesce(v_conflict->'claims', '[]'::jsonb)
    );
  end loop;

  return v_property_id;
end;
$$;

create or replace function public.m3_update_property(
  p_property_id uuid,
  p_schema_version text,
  p_record jsonb,
  p_sources jsonb default '[]'::jsonb,
  p_conflicts jsonb default '[]'::jsonb,
  p_reason text default 'record_update'
)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_source jsonb;
  v_conflict jsonb;
begin
  perform 1 from public.properties where id = p_property_id for update;
  if not found then
    raise exception 'Property % not found', p_property_id using errcode = 'P0002';
  end if;

  update public.properties
  set schema_version = p_schema_version,
      current_record = p_record
  where id = p_property_id;

  insert into public.property_snapshots(property_id, schema_version, record, reason)
  values (p_property_id, p_schema_version, p_record, p_reason);

  insert into public.property_events(property_id, event_type, payload)
  values (p_property_id, 'property.updated', jsonb_build_object('schema_version', p_schema_version, 'reason', p_reason));

  for v_source in select value from jsonb_array_elements(coalesce(p_sources, '[]'::jsonb)) loop
    insert into public.property_sources(
      property_id, source_type, source_url, external_id, source_name, raw_payload, retrieved_at
    ) values (
      p_property_id,
      coalesce(v_source->>'sourceType', 'unknown'),
      v_source->>'sourceUrl',
      v_source->>'externalId',
      v_source->>'sourceName',
      v_source->'rawPayload',
      coalesce((v_source->>'retrievedAt')::timestamptz, now())
    );
  end loop;

  for v_conflict in select value from jsonb_array_elements(coalesce(p_conflicts, '[]'::jsonb)) loop
    insert into public.property_conflicts(property_id, field_path, claims)
    values (
      p_property_id,
      v_conflict->>'fieldPath',
      coalesce(v_conflict->'claims', '[]'::jsonb)
    );
  end loop;
end;
$$;

revoke all on function public.m3_create_property(text,jsonb,jsonb,jsonb,text) from public, anon, authenticated;
revoke all on function public.m3_update_property(uuid,text,jsonb,jsonb,jsonb,text) from public, anon, authenticated;
grant execute on function public.m3_create_property(text,jsonb,jsonb,jsonb,text) to service_role;
grant execute on function public.m3_update_property(uuid,text,jsonb,jsonb,jsonb,text) to service_role;
