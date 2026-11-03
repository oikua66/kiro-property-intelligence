import type {
  PropertyEvent,
  PropertyId,
  PropertyRecord,
  PropertySnapshot,
  SavePropertyInput,
  UpdatePropertyInput,
} from './types';

export interface PropertyMemoryRepository {
  create(input: SavePropertyInput): Promise<PropertyId>;
  get(propertyId: PropertyId): Promise<PropertyRecord | null>;
  update(input: UpdatePropertyInput): Promise<void>;
  listSnapshots(propertyId: PropertyId): Promise<PropertySnapshot[]>;
  listEvents(propertyId: PropertyId): Promise<PropertyEvent[]>;
}
