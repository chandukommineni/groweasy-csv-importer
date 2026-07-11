'use client';

import { BatchProgress } from '@/types/crm';

interface ImportProgressProps {
  progress: BatchProgress | null;
}

/** Progress bar shown while the backend maps batches through the AI. */
export function ImportProgress({ progress }: ImportProgressProps) {
  const percent = progress ? Math.round((progress.processedRows / progress.totalRows) * 100) : 0;

  return (
    <div className="flex flex-col items-center gap-5 py-16 text-center">
      <div className="h-10 w-10 animate-spin rounded-full border-[3px] border-orange-200 border-t-orange-500" aria-hidden />
      <div>
        <p className="text-base font-semibold text-zinc-900">AI is mapping your leads…</p>
        <p className="mt-1 text-sm text-zinc-500">
          {progress
            ? `Batch ${progress.processedBatches} of ${progress.totalBatches} · ${progress.processedRows}/${progress.totalRows} rows processed`
            : 'Uploading and preparing batches…'}
        </p>
      </div>
      <div className="w-full max-w-md">
        <div className="h-2 overflow-hidden rounded-full bg-zinc-100" role="progressbar" aria-valuenow={percent} aria-valuemin={0} aria-valuemax={100}>
          <div
            className="h-full rounded-full bg-orange-500 transition-all duration-500"
            style={{ width: `${Math.max(percent, 4)}%` }}
          />
        </div>
        <p className="mt-2 text-xs text-zinc-400">{percent}%</p>
      </div>
    </div>
  );
}
