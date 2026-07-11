/** Mirrors backend/src/types/crm.ts — the API contract. */

export interface CrmRecord {
  created_at: string;
  name: string;
  email: string;
  country_code: string;
  mobile_without_country_code: string;
  company: string;
  city: string;
  state: string;
  country: string;
  lead_owner: string;
  crm_status: string;
  crm_note: string;
  data_source: string;
  possession_time: string;
  description: string;
}

export const CRM_FIELDS: (keyof CrmRecord)[] = [
  'created_at',
  'name',
  'email',
  'country_code',
  'mobile_without_country_code',
  'company',
  'city',
  'state',
  'country',
  'lead_owner',
  'crm_status',
  'crm_note',
  'data_source',
  'possession_time',
  'description',
];

export type RawRow = Record<string, string>;

export interface SkippedRecord {
  rowIndex: number;
  raw: RawRow;
  reason: string;
}

export interface ImportResult {
  imported: CrmRecord[];
  skipped: SkippedRecord[];
  summary: {
    totalRows: number;
    totalImported: number;
    totalSkipped: number;
  };
}

export interface BatchProgress {
  processedBatches: number;
  totalBatches: number;
  processedRows: number;
  totalRows: number;
}
