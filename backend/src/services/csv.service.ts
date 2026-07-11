import Papa from 'papaparse';
import { RawRow } from '../types/crm';

export interface ParsedCsv {
  headers: string[];
  rows: RawRow[];
}

export class CsvParseError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'CsvParseError';
  }
}

/**
 * Parses a CSV buffer into header-keyed row objects.
 * Makes no assumption about column names — headers are passed through as-is.
 */
export function parseCsv(buffer: Buffer): ParsedCsv {
  const text = buffer.toString('utf-8').replace(/^﻿/, '');
  if (!text.trim()) {
    throw new CsvParseError('The uploaded file is empty.');
  }

  const result = Papa.parse<RawRow>(text, {
    header: true,
    skipEmptyLines: 'greedy',
    transformHeader: (h) => h.trim(),
  });

  const fatalErrors = result.errors.filter((e) => e.type === 'Delimiter' || e.type === 'Quotes');
  if (fatalErrors.length > 0) {
    throw new CsvParseError(`Could not parse CSV: ${fatalErrors[0]?.message ?? 'invalid format'}`);
  }

  const headers = (result.meta.fields ?? []).filter((h) => h !== '');
  if (headers.length === 0) {
    throw new CsvParseError('No column headers found in the CSV.');
  }

  // Drop rows where every cell is empty (papaparse can emit these on trailing newlines).
  const rows = result.data.filter((row) => Object.values(row).some((v) => v && v.trim() !== ''));
  if (rows.length === 0) {
    throw new CsvParseError('The CSV contains headers but no data rows.');
  }

  return { headers, rows };
}
