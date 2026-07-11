'use client';

import { useCallback, useState } from 'react';
import { FileDropzone } from '@/components/FileDropzone';
import { ImportProgress } from '@/components/ImportProgress';
import { PreviewStep } from '@/components/PreviewStep';
import { ResultsStep } from '@/components/ResultsStep';
import { parseCsvFile, ParsedPreview } from '@/lib/parseCsv';
import { useImport } from '@/hooks/useImport';

type Step = 'upload' | 'preview' | 'processing' | 'results';

const STEPS: { key: Step; label: string }[] = [
  { key: 'upload', label: 'Upload' },
  { key: 'preview', label: 'Preview' },
  { key: 'processing', label: 'AI Import' },
  { key: 'results', label: 'Results' },
];

export default function Home() {
  const [step, setStep] = useState<Step>('upload');
  const [file, setFile] = useState<File | null>(null);
  const [preview, setPreview] = useState<ParsedPreview | null>(null);
  const [parseError, setParseError] = useState<string | null>(null);
  const { progress, result, error, startImport, reset } = useImport();

  const handleFile = useCallback(async (accepted: File) => {
    setParseError(null);
    try {
      const parsed = await parseCsvFile(accepted);
      setFile(accepted);
      setPreview(parsed);
      setStep('preview');
    } catch (err) {
      setParseError(err instanceof Error ? err.message : 'Could not read this file.');
    }
  }, []);

  const handleConfirm = useCallback(async () => {
    if (!file) return;
    setStep('processing');
    await startImport(file);
    setStep('results');
  }, [file, startImport]);

  const handleReset = useCallback(() => {
    reset();
    setFile(null);
    setPreview(null);
    setParseError(null);
    setStep('upload');
  }, [reset]);

  const stepIndex = STEPS.findIndex((s) => s.key === step);

  return (
    <div className="min-h-screen bg-zinc-50">
      <header className="border-b border-zinc-200 bg-white">
        <div className="mx-auto flex max-w-6xl items-center gap-3 px-4 py-4 sm:px-6">
          <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-zinc-900 text-sm font-bold text-white">
            G
          </div>
          <div>
            <h1 className="text-base font-bold text-zinc-900">GrowEasy · AI CSV Importer</h1>
            <p className="text-xs text-zinc-500">Import leads from any CSV — AI maps the columns for you.</p>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-6xl px-4 py-8 sm:px-6">
        <nav aria-label="Import steps" className="mb-8 flex items-center justify-center gap-2 sm:gap-4">
          {STEPS.map((s, i) => (
            <div key={s.key} className="flex items-center gap-2 sm:gap-4">
              <div className="flex items-center gap-2">
                <span
                  className={`flex h-7 w-7 items-center justify-center rounded-full text-xs font-bold ${
                    i < stepIndex
                      ? 'bg-emerald-500 text-white'
                      : i === stepIndex
                        ? 'bg-orange-500 text-white'
                        : 'border border-zinc-300 bg-white text-zinc-400'
                  }`}
                >
                  {i < stepIndex ? '✓' : i + 1}
                </span>
                <span className={`hidden text-sm sm:inline ${i === stepIndex ? 'font-semibold text-zinc-900' : 'text-zinc-500'}`}>
                  {s.label}
                </span>
              </div>
              {i < STEPS.length - 1 && <div className="h-px w-6 bg-zinc-300 sm:w-10" aria-hidden />}
            </div>
          ))}
        </nav>

        <section className="rounded-3xl border border-zinc-200 bg-white p-4 shadow-sm sm:p-8">
          {step === 'upload' && (
            <div className="mx-auto max-w-2xl">
              <h2 className="mb-1 text-lg font-bold text-zinc-900">Import Leads via CSV</h2>
              <p className="mb-6 text-sm text-zinc-500">
                Upload a CSV from any source — Facebook Leads, Google Ads, other CRMs, or hand-made
                sheets. Column names don&apos;t need to match: AI maps them to GrowEasy CRM fields.
              </p>
              <FileDropzone onFileAccepted={handleFile} />
              {parseError && (
                <p role="alert" className="mt-3 rounded-lg border border-red-200 bg-red-50 px-4 py-2.5 text-sm text-red-700">
                  {parseError}
                </p>
              )}
            </div>
          )}

          {step === 'preview' && preview && file && (
            <PreviewStep
              fileName={file.name}
              fileSize={file.size}
              preview={preview}
              onConfirm={handleConfirm}
              onCancel={handleReset}
            />
          )}

          {step === 'processing' && <ImportProgress progress={progress} />}

          {step === 'results' &&
            (error ? (
              <div className="flex flex-col items-center gap-4 py-16 text-center">
                <div className="flex h-12 w-12 items-center justify-center rounded-full bg-red-50 text-red-500">
                  <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
                    <circle cx="12" cy="12" r="10" />
                    <path d="M12 8v4M12 16h.01" />
                  </svg>
                </div>
                <div>
                  <p className="text-base font-semibold text-zinc-900">Import failed</p>
                  <p className="mt-1 max-w-md text-sm text-zinc-500">{error}</p>
                </div>
                <button
                  onClick={handleReset}
                  className="rounded-xl bg-orange-500 px-6 py-2.5 text-sm font-semibold text-white shadow-sm transition-colors hover:bg-orange-600"
                >
                  Try again
                </button>
              </div>
            ) : result ? (
              <ResultsStep result={result} onReset={handleReset} />
            ) : null)}
        </section>
      </main>
    </div>
  );
}
