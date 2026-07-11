'use client';

import { useMemo, useState } from 'react';
import Papa from 'papaparse';
import { DataTable } from './DataTable';
import { CRM_FIELDS, ImportResult } from '@/types/crm';

interface ResultsStepProps {
  result: ImportResult;
  onReset: () => void;
}

const STATUS_STYLES: Record<string, string> = {
  GOOD_LEAD_FOLLOW_UP: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  SALE_DONE: 'bg-sky-50 text-sky-700 border-sky-200',
  DID_NOT_CONNECT: 'bg-amber-50 text-amber-700 border-amber-200',
  BAD_LEAD: 'bg-red-50 text-red-600 border-red-200',
};

function StatCard({ label, value, tone }: { label: string; value: number; tone: 'neutral' | 'good' | 'bad' }) {
  const toneClass =
    tone === 'good' ? 'text-emerald-600' : tone === 'bad' ? 'text-red-500' : 'text-zinc-900';
  return (
    <div className="flex-1 rounded-2xl border border-zinc-200 bg-white px-5 py-4 shadow-sm">
      <p className="text-xs font-medium uppercase tracking-wide text-zinc-500">{label}</p>
      <p className={`mt-1 text-3xl font-bold ${toneClass}`}>{value}</p>
    </div>
  );
}

/** Final screen: summary stats, imported CRM records, skipped rows, CSV export. */
export function ResultsStep({ result, onReset }: ResultsStepProps) {
  const [tab, setTab] = useState<'imported' | 'skipped'>('imported');

  const skippedHeaders = useMemo(() => {
    const keys = new Set<string>();
    result.skipped.forEach((s) => Object.keys(s.raw).forEach((k) => keys.add(k)));
    return ['Row #', 'Skip reason', ...keys];
  }, [result.skipped]);

  const skippedRows = useMemo(
    () =>
      result.skipped.map((s) => ({
        'Row #': String(s.rowIndex + 1),
        'Skip reason': s.reason,
        ...s.raw,
      })),
    [result.skipped]
  );

  const downloadCsv = () => {
    const csv = Papa.unparse(
      result.imported.map((r) => {
        const row: Record<string, string> = {};
        CRM_FIELDS.forEach((f) => (row[f] = r[f]));
        return row;
      }),
      { columns: CRM_FIELDS }
    );
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = 'groweasy-crm-import.csv';
    link.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="flex flex-col gap-5">
      <div className="flex flex-col gap-3 sm:flex-row">
        <StatCard label="Total rows" value={result.summary.totalRows} tone="neutral" />
        <StatCard label="Imported" value={result.summary.totalImported} tone="good" />
        <StatCard label="Skipped" value={result.summary.totalSkipped} tone={result.summary.totalSkipped > 0 ? 'bad' : 'neutral'} />
      </div>

      <div className="flex items-center justify-between gap-3">
        <div className="flex rounded-xl border border-zinc-200 bg-zinc-50 p-1 text-sm font-medium">
          <button
            onClick={() => setTab('imported')}
            className={`rounded-lg px-4 py-1.5 transition-colors ${
              tab === 'imported' ? 'bg-white text-zinc-900 shadow-sm' : 'text-zinc-500 hover:text-zinc-700'
            }`}
          >
            Imported ({result.summary.totalImported})
          </button>
          <button
            onClick={() => setTab('skipped')}
            className={`rounded-lg px-4 py-1.5 transition-colors ${
              tab === 'skipped' ? 'bg-white text-zinc-900 shadow-sm' : 'text-zinc-500 hover:text-zinc-700'
            }`}
          >
            Skipped ({result.summary.totalSkipped})
          </button>
        </div>
        {result.imported.length > 0 && (
          <button
            onClick={downloadCsv}
            className="rounded-xl border border-zinc-300 bg-white px-4 py-2 text-sm font-semibold text-zinc-700 transition-colors hover:bg-zinc-50"
          >
            Download CSV
          </button>
        )}
      </div>

      {tab === 'imported' ? (
        result.imported.length > 0 ? (
          <DataTable
            headers={CRM_FIELDS}
            rows={result.imported as unknown as Record<string, string>[]}
            renderCell={(header, value) => {
              if (header === 'crm_status' && value) {
                return (
                  <span className={`inline-block rounded-full border px-2.5 py-0.5 text-xs font-medium ${STATUS_STYLES[value] ?? 'bg-zinc-50 text-zinc-600 border-zinc-200'}`}>
                    {value}
                  </span>
                );
              }
              return value || <span className="text-zinc-300">—</span>;
            }}
          />
        ) : (
          <p className="rounded-xl border border-zinc-200 bg-zinc-50 px-4 py-8 text-center text-sm text-zinc-500">
            No records could be imported from this file.
          </p>
        )
      ) : result.skipped.length > 0 ? (
        <DataTable headers={skippedHeaders} rows={skippedRows} />
      ) : (
        <p className="rounded-xl border border-zinc-200 bg-zinc-50 px-4 py-8 text-center text-sm text-zinc-500">
          Nothing was skipped — every row was imported. 🎉
        </p>
      )}

      <div className="flex justify-end">
        <button
          onClick={onReset}
          className="rounded-xl bg-orange-500 px-6 py-2.5 text-sm font-semibold text-white shadow-sm transition-colors hover:bg-orange-600"
        >
          Import another file
        </button>
      </div>
    </div>
  );
}
