'use client';

import { useCallback, useRef, useState } from 'react';
import { BatchProgress, ImportResult } from '@/types/crm';

const API_URL = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:4000';

export type ImportStatus = 'idle' | 'processing' | 'done' | 'error';

interface SseEvent {
  event: string;
  data: string;
}

/** Parses complete SSE frames out of a text buffer; returns leftover text. */
function drainSseBuffer(buffer: string, onEvent: (e: SseEvent) => void): string {
  const frames = buffer.split('\n\n');
  const leftover = frames.pop() ?? '';
  for (const frame of frames) {
    let event = 'message';
    let data = '';
    for (const line of frame.split('\n')) {
      if (line.startsWith('event: ')) event = line.slice(7).trim();
      else if (line.startsWith('data: ')) data += line.slice(6);
    }
    if (data) onEvent({ event, data });
  }
  return leftover;
}

/**
 * Uploads the CSV to the backend and consumes its SSE response:
 * live batch progress, then the final import result.
 */
export function useImport() {
  const [status, setStatus] = useState<ImportStatus>('idle');
  const [progress, setProgress] = useState<BatchProgress | null>(null);
  const [result, setResult] = useState<ImportResult | null>(null);
  const [error, setError] = useState<string | null>(null);
  const abortRef = useRef<AbortController | null>(null);

  const startImport = useCallback(async (file: File) => {
    setStatus('processing');
    setProgress(null);
    setResult(null);
    setError(null);

    const abort = new AbortController();
    abortRef.current = abort;

    try {
      const formData = new FormData();
      formData.append('file', file);

      const response = await fetch(`${API_URL}/api/import`, {
        method: 'POST',
        body: formData,
        signal: abort.signal,
      });

      if (!response.ok || !response.body) {
        const body = await response.json().catch(() => null);
        throw new Error(body?.error ?? `Import failed (HTTP ${response.status})`);
      }

      const reader = response.body.getReader();
      const decoder = new TextDecoder();
      let buffer = '';
      let finalResult: ImportResult | null = null;
      let serverError: string | null = null;

      const handleEvent = ({ event, data }: SseEvent) => {
        if (event === 'progress') setProgress(JSON.parse(data));
        else if (event === 'complete') finalResult = JSON.parse(data);
        else if (event === 'error') serverError = (JSON.parse(data) as { message: string }).message;
      };

      for (;;) {
        const { done, value } = await reader.read();
        if (done) break;
        buffer += decoder.decode(value, { stream: true });
        buffer = drainSseBuffer(buffer, handleEvent);
      }
      drainSseBuffer(buffer + '\n\n', handleEvent);

      if (serverError) throw new Error(serverError);
      if (!finalResult) throw new Error('The server closed the connection before finishing.');

      setResult(finalResult);
      setStatus('done');
    } catch (err) {
      if (abort.signal.aborted) return;
      setError(err instanceof Error ? err.message : 'Import failed unexpectedly.');
      setStatus('error');
    }
  }, []);

  const reset = useCallback(() => {
    abortRef.current?.abort();
    setStatus('idle');
    setProgress(null);
    setResult(null);
    setError(null);
  }, []);

  return { status, progress, result, error, startImport, reset };
}
