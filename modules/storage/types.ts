export type PropertyRecord = Record<string, unknown>;

export type PropertyId = string;

export interface PropertySnapshot {
  id: string;
  propertyId: PropertyId;
  schemaVersion: string;
  record: PropertyRecord;
  reason?: string | null;
  createdAt: string;
}

export interface PropertyEvent {
  id: string;
  propertyId: PropertyId;
  eventType: string;
  payload: Record<string, unknown>;
  createdAt: string;
}

export interface PropertySourceInput {
  sourceType: string;
  sourceUrl?: string | null;
  externalId?: string | null;
  sourceName?: string | null;
  rawPayload?: Record<string, unknown> | null;
  retrievedAt?: string;
}

export interface PropertyConflictInput {
  fieldPath: string;
  claims: unknown[];
}

export interface SavePropertyInput {
  schemaVersion: string;
  record: PropertyRecord;
  sources?: PropertySourceInput[];
  conflicts?: PropertyConflictInput[];
  reason?: string;
}

export interface UpdatePropertyInput extends SavePropertyInput {
  propertyId: PropertyId;
}
