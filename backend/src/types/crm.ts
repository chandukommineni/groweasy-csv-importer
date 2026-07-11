/** Allowed values for `crm_status`. Anything else is blanked during validation. */
export const CRM_STATUSES = [
  'GOOD_LEAD_FOLLOW_UP',
  'DID_NOT_CONNECT',
  'BAD_LEAD',
  'SALE_DONE',
] as const;
export type CrmStatus = (typeof CRM_STATUSES)[number];

/** Allowed values for `data_source`. Anything else is blanked during validation. */
export const DATA_SOURCES = [
  'leads_on_demand',
  'meridian_tower',
  'eden_park',
  'varah_swamy',
  'sarjapur_plots',
] as const;
export type DataSource = (typeof DATA_SOURCES)[number];

/** A lead in GrowEasy CRM format. Unknown fields are empty strings. */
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
  crm_status: CrmStatus | '';
  crm_note: string;
  data_source: DataSource | '';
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

/** A raw CSV row keyed by its original headers. */
export type RawRow = Record<string, string>;

/** What the AI returns per row, before code-level validation. */
export interface ExtractedRecord extends CrmRecord {
  /** Index of the source row within the batch sent to the model. */
  row_index: number;
}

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
