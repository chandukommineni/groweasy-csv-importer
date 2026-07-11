import {
  CRM_FIELDS,
  CRM_STATUSES,
  CrmRecord,
  DATA_SOURCES,
  ExtractedRecord,
  RawRow,
  SkippedRecord,
} from '../types/crm';

export interface ValidatedBatch {
  imported: { rowIndex: number; record: CrmRecord }[];
  skipped: SkippedRecord[];
}

/** Replaces raw line breaks so every value stays on a single CSV row. */
function toSingleLine(value: string): string {
  return value.replace(/\r\n|\r|\n/g, '\\n').trim();
}

function isValidDate(value: string): boolean {
  return !isNaN(new Date(value).getTime());
}

function hasContactInfo(record: CrmRecord): boolean {
  const hasEmail = record.email.includes('@');
  const hasMobile = record.mobile_without_country_code.replace(/\D/g, '').length >= 5;
  return hasEmail || hasMobile;
}

/**
 * Enforces business rules on AI output. The model is prompted to follow these
 * rules, but we never trust it blindly:
 *  - enum whitelists for crm_status / data_source
 *  - created_at must be parseable by `new Date()`
 *  - rows without email AND mobile are skipped
 *  - all values flattened to a single line for CSV compatibility
 */
export function validateExtracted(
  extracted: ExtractedRecord[],
  sourceRows: Map<number, RawRow>
): ValidatedBatch {
  const imported: { rowIndex: number; record: CrmRecord }[] = [];
  const skipped: SkippedRecord[] = [];

  for (const raw of extracted) {
    const rowIndex = raw.row_index;
    const sourceRow = sourceRows.get(rowIndex) ?? {};

    const record = {} as CrmRecord;
    for (const field of CRM_FIELDS) {
      record[field] = toSingleLine(String(raw[field] ?? '')) as never;
    }

    if (!CRM_STATUSES.includes(record.crm_status as never)) {
      record.crm_status = '';
    }
    if (!DATA_SOURCES.includes(record.data_source as never)) {
      record.data_source = '';
    }
    if (record.created_at && !isValidDate(record.created_at)) {
      record.created_at = '';
    }

    if (!hasContactInfo(record)) {
      skipped.push({ rowIndex, raw: sourceRow, reason: 'No email or mobile number' });
      continue;
    }

    imported.push({ rowIndex, record });
  }

  return { imported, skipped };
}
