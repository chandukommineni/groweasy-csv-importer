'use client';

import { DataTable } from './DataTable';
import { ParsedPreview } from '@/lib/parseCsv';

interface PreviewStepProps {
  fileName: string;
  fileSize: number;
  preview: ParsedPreview;
  onConfirm: () => void;
  onCancel: () => void;
}

function formatSize(bytes: number): string {
  return bytes < 1024 * 1024 ? `${(bytes / 1024).toFixed(1)} KB` : `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

/** Shows the raw parsed CSV and asks for confirmation before any AI runs. */
export function PreviewStep({ fileName, fileSize, preview, onConfirm, onCancel }: PreviewStepProps) {
  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-emerald-50 text-emerald-600">
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
              <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" />
              <path d="M14 2v6h6" />
            </svg>
          </div>
          <div>
            <p className="text-sm font-semibold text-zinc-900">{fileName}</p>
            <p className="text-xs text-zinc-500">
              {formatSize(fileSize)} · {preview.rows.length} rows · {preview.headers.length} columns
            </p>
          </div>
        </div>
        <p className="text-xs text-zinc-500">Review your data, then confirm to run AI mapping.</p>
      </div>

      <DataTable headers={preview.headers} rows={preview.rows} />

      <div className="flex flex-col-reverse gap-3 sm:flex-row sm:justify-end">
        <button
          onClick={onCancel}
          className="rounded-xl border border-zinc-300 bg-white px-6 py-2.5 text-sm font-semibold text-zinc-700 transition-colors hover:bg-zinc-50"
        >
          Cancel
        </button>
        <button
          onClick={onConfirm}
          className="rounded-xl bg-orange-500 px-6 py-2.5 text-sm font-semibold text-white shadow-sm transition-colors hover:bg-orange-600"
        >
          Confirm Import
        </button>
      </div>
    </div>
  );
}
