import { Request, Response } from 'express';
import { getGeminiClient } from '../lib/gemini';
import { mapRowsToCrm } from '../services/ai-mapper.service';
import { CsvParseError, parseCsv } from '../services/csv.service';

function sendEvent(res: Response, event: string, data: unknown): void {
  res.write(`event: ${event}\ndata: ${JSON.stringify(data)}\n\n`);
}

/**
 * POST /api/import — accepts a CSV file (multipart field "file") and responds
 * with an SSE stream: `progress` events per processed batch, then a single
 * `complete` event with the full import result, or an `error` event.
 */
export async function importCsv(req: Request, res: Response): Promise<void> {
  if (!req.file) {
    res.status(400).json({ error: 'No file uploaded. Send the CSV as multipart field "file".' });
    return;
  }

  res.setHeader('Content-Type', 'text/event-stream');
  res.setHeader('Cache-Control', 'no-cache');
  res.setHeader('Connection', 'keep-alive');
  res.flushHeaders();

  try {
    getGeminiClient(); // fail fast with a clear error if the API key is missing
    const { headers, rows } = parseCsv(req.file.buffer);
    sendEvent(res, 'start', { totalRows: rows.length });

    const result = await mapRowsToCrm(headers, rows, (progress) => {
      sendEvent(res, 'progress', progress);
    });

    sendEvent(res, 'complete', result);
  } catch (error) {
    const message =
      error instanceof CsvParseError
        ? error.message
        : error instanceof Error && error.message.includes('GEMINI_API_KEY')
          ? 'AI service is not configured on the server.'
          : 'Import failed due to an unexpected server error.';
    console.error('[import] failed:', error);
    sendEvent(res, 'error', { message });
  } finally {
    res.end();
  }
}
