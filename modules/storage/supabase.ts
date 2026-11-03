import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import type { PropertyMemoryRepository } from './repository';
import type {
  PropertyEvent,
  PropertyId,
  PropertyRecord,
  PropertySnapshot,
  SavePropertyInput,
  UpdatePropertyInput,
} from './types';

export function createPropertyMemoryClient(
  url = process.env.SUPABASE_URL,
  serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY,
): PropertyMemoryRepository {
  if (!url || !serviceRoleKey) {
    throw new Error('SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY are required for M3 storage');
  }

  const client = createClient(url, serviceRoleKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  });

  return new SupabasePropertyMemoryRepository(client);
}

export class SupabasePropertyMemoryRepository implements PropertyMemoryRepository {
  constructor(private readonly client: SupabaseClient) {}

  async create(input: SavePropertyInput): Promise<PropertyId> {
    const { data, error } = await this.client.rpc('m3_create_property', {
      p_schema_version: input.schemaVersion,
      p_record: input.record,
      p_sources: input.sources ?? [],
      p_conflicts: input.conflicts ?? [],
      p_reason: input.reason ?? 'initial_create',
    });

    if (error) throw error;
    if (!data) throw new Error('M3 create did not return a property ID');
    return String(data);
  }

  async get(propertyId: PropertyId): Promise<PropertyRecord | null> {
    const { data, error } = await this.client
      .from('properties')
      .select('current_record')
      .eq('id', propertyId)
      .maybeSingle();

    if (error) throw error;
    return (data?.current_record as PropertyRecord | undefined) ?? null;
  }

  async update(input: UpdatePropertyInput): Promise<void> {
    const { error } = await this.client.rpc('m3_update_property', {
      p_property_id: input.propertyId,
      p_schema_version: input.schemaVersion,
      p_record: input.record,
      p_sources: input.sources ?? [],
      p_conflicts: input.conflicts ?? [],
      p_reason: input.reason ?? 'record_update',
    });

    if (error) throw error;
  }

  async listSnapshots(propertyId: PropertyId): Promise<PropertySnapshot[]> {
    const { data, error } = await this.client
      .from('property_snapshots')
      .select('id, property_id, schema_version, record, reason, created_at')
      .eq('property_id', propertyId)
      .order('created_at', { ascending: false });

    if (error) throw error;
    return (data ?? []).map((row) => ({
      id: String(row.id),
      propertyId: String(row.property_id),
      schemaVersion: String(row.schema_version),
      record: row.record as PropertyRecord,
      reason: row.reason,
      createdAt: String(row.created_at),
    }));
  }

  async listEvents(propertyId: PropertyId): Promise<PropertyEvent[]> {
    const { data, error } = await this.client
      .from('property_events')
      .select('id, property_id, event_type, payload, created_at')
      .eq('property_id', propertyId)
      .order('created_at', { ascending: false });

    if (error) throw error;
    return (data ?? []).map((row) => ({
      id: String(row.id),
      propertyId: String(row.property_id),
      eventType: String(row.event_type),
      payload: (row.payload ?? {}) as Record<string, unknown>,
      createdAt: String(row.created_at),
    }));
  }
}
