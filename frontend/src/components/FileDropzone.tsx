'use client';

import { useCallback, useRef, useState } from 'react';

const MAX_FILE_SIZE = 5 * 1024 * 1024;

interface FileDropzoneProps {
  onFileAccepted: (file: File) => void;
}

/** Drag & drop + click-to-browse CSV upload with client-side validation. */
export function FileDropzone({ onFileAccepted }: FileDropzoneProps) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [isDragging, setIsDragging] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const acceptFile = useCallback(
    (file: File | undefined) => {
      setError(null);
      if (!file) return;
      if (!file.name.toLowerCase().endsWith('.csv')) {
        setError('Only .csv files are supported.');
        return;
      }
      if (file.size === 0) {
        setError('This file is empty.');
        return;
      }
      if (file.size > MAX_FILE_SIZE) {
        setError('File is too large. Maximum size is 5 MB.');
        return;
      }
      onFileAccepted(file);
    },
    [onFileAccepted]
  );

  return (
    <div className="w-full">
      <div
        role="button"
        tabIndex={0}
        aria-label="Upload CSV file"
        onClick={() => inputRef.current?.click()}
        onKeyDown={(e) => e.key === 'Enter' && inputRef.current?.click()}
        onDragOver={(e) => {
          e.preventDefault();
          setIsDragging(true);
        }}
        onDragLeave={() => setIsDragging(false)}
        onDrop={(e) => {
          e.preventDefault();
          setIsDragging(false);
          acceptFile(e.dataTransfer.files[0]);
        }}
        className={`flex cursor-pointer flex-col items-center justify-center gap-3 rounded-2xl border-2 border-dashed px-6 py-16 text-center transition-colors ${
          isDragging
            ? 'border-orange-400 bg-orange-50'
            : 'border-zinc-300 bg-white hover:border-orange-300 hover:bg-orange-50/40'
        }`}
      >
        <div className="flex h-12 w-12 items-center justify-center rounded-xl border border-zinc-200 bg-white text-orange-500 shadow-sm">
          <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
            <path d="M12 19V5" />
            <path d="m5 12 7-7 7 7" />
            <path d="M5 21h14" />
          </svg>
        </div>
        <div>
          <p className="text-base font-semibold text-zinc-900">Drop your CSV file here</p>
          <p className="mt-1 text-sm text-zinc-500">or click to browse files</p>
        </div>
        <p className="rounded-full border border-zinc-200 bg-zinc-50 px-3 py-1 text-xs text-zinc-500">
          Supported file: .csv (max 5MB) — any column layout works
        </p>
        <input
          ref={inputRef}
          type="file"
          accept=".csv,text/csv"
          className="hidden"
          onChange={(e) => {
            acceptFile(e.target.files?.[0]);
            e.target.value = '';
          }}
        />
      </div>
      {error && (
        <p role="alert" className="mt-3 rounded-lg border border-red-200 bg-red-50 px-4 py-2.5 text-sm text-red-700">
          {error}
        </p>
      )}
    </div>
  );
}
