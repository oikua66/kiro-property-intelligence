import type { PropertyRecord } from '../storage/types';

export interface RenderOptions {
  title?: string;
  locale?: string;
  includeRawJson?: boolean;
}

export interface RenderedPropertyPage {
  propertyId: string;
  title: string;
  html: string;
  sourceCount: number;
  conflictCount: number;
}

export interface PropertyRenderer {
  render(record: PropertyRecord, options?: RenderOptions): RenderedPropertyPage;
}
