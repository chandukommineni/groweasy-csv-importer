import { EXTRACTION_RESPONSE_SCHEMA, GEMINI_MODEL, getGeminiClient } from '../lib/gemini';
import { buildBatchPrompt, EXTRACTION_SYSTEM_PROMPT } from '../prompts/extraction.prompt';
import { BatchProgress, ExtractedRecord, ImportResult, RawRow, SkippedRecord } from '../types/crm';
import { validateExtracted } from './validation.service';

const BATCH_SIZE = 20;
const CONCURRENCY = 3;
const MAX_RETRIES = 2;
const RETRY_DELAYS_MS = [1000, 3000];

interface Batch {
  startIndex: number;
  rows: RawRow[];
}

function chunkRows(rows: RawRow[]): Batch[] {
  const batches: Batch[] = [];
  for (let i = 0; i < rows.length; i += BATCH_SIZE) {
    batches.push({ startIndex: i, rows: rows.slice(i, i + BATCH_SIZE) });
  }
  return batches;
}

const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

/** Calls Gemini for one batch with structured output; retries with backoff. */
async function extractBatch(headers: string[], batch: Batch): Promise<ExtractedRecord[]> {
  let lastError: unknown;
  for (let attempt = 0; attempt <= MAX_RETRIES; attempt++) {
    try {
      const response = await getGeminiClient().models.generateContent({
        model: GEMINI_MODEL(),
        contents: buildBatchPrompt(headers, batch.rows, batch.startIndex),
        config: {
          systemInstruction: EXTRACTION_SYSTEM_PROMPT,
          responseMimeType: 'application/json',
          responseSchema: EXTRACTION_RESPONSE_SCHEMA,
          temperature: 0,
        },
      });
      const parsed = JSON.parse(response.text ?? '') as { extracted: ExtractedRecord[] };
      if (!Array.isArray(parsed.extracted)) {
        throw new Error('Model response missing "extracted" array');
      }
      return parsed.extracted;
    } catch (error) {
      lastError = error;
      if (attempt < MAX_RETRIES) {
        await sleep(RETRY_DELAYS_MS[attempt] ?? 3000);
      }
    }
  }
  throw lastError;
}

/** Simple promise pool: runs `worker` over `items` with bounded concurrency. */
async function runPool<T>(items: T[], limit: number, worker: (item: T) => Promise<void>): Promise<void> {
  let next = 0;
  const runners = Array.from({ length: Math.min(limit, items.length) }, async () => {
    while (next < items.length) {
      const item = items[next++];
      if (item !== undefined) {
        await worker(item);
      }
    }
  });
  await Promise.all(runners);
}

/**
 * Maps raw CSV rows to CRM records: batches rows, extracts each batch via
 * Gemini (with retry), validates the output, and reports progress as batches
 * complete. A batch that fails all retries becomes skipped rows, never a
 * failed import.
 */
export async function mapRowsToCrm(
  headers: string[],
  rows: RawRow[],
  onProgress: (progress: BatchProgress) => void
): Promise<ImportResult> {
  const batches = chunkRows(rows);
  const importedByIndex = new Map<number, ImportResult['imported'][number]>();
  const skipped: SkippedRecord[] = [];

  let processedBatches = 0;
  let processedRows = 0;

  await runPool(batches, CONCURRENCY, async (batch) => {
    const sourceRows = new Map(batch.rows.map((row, i) => [batch.startIndex + i, row]));
    try {
      const extracted = await extractBatch(headers, batch);
      const result = validateExtracted(extracted, sourceRows);

      for (const { rowIndex, record } of result.imported) {
        importedByIndex.set(rowIndex, record);
      }
      skipped.push(...result.skipped);

      // Rows the model silently dropped are surfaced as skipped, not lost.
      const returned = new Set(extracted.map((r) => r.row_index));
      for (const [rowIndex, raw] of sourceRows) {
        if (!returned.has(rowIndex)) {
          skipped.push({ rowIndex, raw, reason: 'AI did not return this row' });
        }
      }
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Unknown error';
      for (const [rowIndex, raw] of sourceRows) {
        skipped.push({ rowIndex, raw, reason: `AI processing failed: ${message}` });
      }
    } finally {
      processedBatches++;
      processedRows += batch.rows.length;
      onProgress({
        processedBatches,
        totalBatches: batches.length,
        processedRows,
        totalRows: rows.length,
      });
    }
  });

  const imported = [...importedByIndex.entries()]
    .sort(([a], [b]) => a - b)
    .map(([, record]) => record);
  skipped.sort((a, b) => a.rowIndex - b.rowIndex);

  return {
    imported,
    skipped,
    summary: {
      totalRows: rows.length,
      totalImported: imported.length,
      totalSkipped: skipped.length,
    },
  };
}
