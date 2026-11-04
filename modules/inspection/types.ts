import type { PropertyRecord } from '../storage/types';

export type InspectionStatus = 'unchecked' | 'ok' | 'attention' | 'not_accessible';

export interface ChecklistItem {
  id: string;
  section: string;
  title: string;
  guidance: string;
  recommended: boolean;
  status: InspectionStatus;
  comment: string;
  mediaRefs: string[];
}
export interface InspectionChecklist {
  schemaVersion: '0.1';
  propertyId: string;
  propertyType: 'apartment' | 'house' | 'general';
  generatedAt: string;
  items: ChecklistItem[];
  disclaimer: string;
}
export type ChecklistProperty = PropertyRecord;
