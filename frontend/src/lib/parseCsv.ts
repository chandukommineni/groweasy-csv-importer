import Papa from 'papaparse';
import { RawRow } from '@/types/crm';

export interface ParsedPreview {
  headers: string[];
  rows: RawRow[];
}

/** Parses a CSV file in the browser for preview. No AI involved. */
export function parseCsvFile(file: File): Promise<ParsedPreview> {
  return new Promise((resolve, reject) => {
    Papa.parse<RawRow>(file, {
      header: true,
      skipEmptyLines: 'greedy',
      transformHeader: (h) => h.trim(),
      complete: (result) => {
        const headers = (result.meta.fields ?? []).filter((h) => h !== '');
        const rows = result.data.filter((row) =>
          Object.values(row).some((v) => v && v.trim() !== '')
        );
        if (headers.length === 0 || rows.length === 0) {
          reject(new Error('This CSV has no readable headers or data rows.'));
          return;
        }
        resolve({ headers, rows });
      },
      error: (error) => reject(new Error(`Could not parse CSV: ${error.message}`)),
    });
  });
}
