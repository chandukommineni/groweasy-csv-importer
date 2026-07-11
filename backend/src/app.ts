import cors from 'cors';
import express from 'express';
import { errorHandler } from './middleware/error.middleware';
import { importRouter } from './routes/import.route';

export function createApp(): express.Express {
  const app = express();

  app.use(
    cors({
      origin: process.env.FRONTEND_ORIGIN?.split(',') ?? '*',
    })
  );
  app.use(express.json());

  app.get('/health', (_req, res) => {
    res.json({ status: 'ok' });
  });

  app.use('/api', importRouter);
  app.use(errorHandler);

  return app;
}
