import { NextFunction, Request, Response } from 'express';
import { MulterError } from 'multer';

export function errorHandler(err: unknown, _req: Request, res: Response, _next: NextFunction): void {
  if (res.headersSent) {
    res.end();
    return;
  }

  if (err instanceof MulterError && err.code === 'LIMIT_FILE_SIZE') {
    res.status(413).json({ error: 'File is too large. Maximum size is 5 MB.' });
    return;
  }

  const message = err instanceof Error ? err.message : 'Internal server error';
  const status = message === 'Only .csv files are supported.' ? 415 : 500;
  if (status === 500) {
    console.error('[error]', err);
  }
  res.status(status).json({ error: status === 500 ? 'Internal server error' : message });
}
