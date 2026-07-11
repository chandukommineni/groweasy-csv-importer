import { Router } from 'express';
import multer from 'multer';
import { importCsv } from '../controllers/import.controller';

const MAX_FILE_SIZE = 5 * 1024 * 1024; // 5 MB, matching the GrowEasy upload dialog

const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: MAX_FILE_SIZE },
  fileFilter: (_req, file, cb) => {
    const isCsv =
      file.mimetype === 'text/csv' ||
      file.mimetype === 'application/vnd.ms-excel' ||
      file.originalname.toLowerCase().endsWith('.csv');
    if (isCsv) {
      cb(null, true);
    } else {
      cb(new Error('Only .csv files are supported.'));
    }
  },
});

export const importRouter = Router();

importRouter.post('/import', upload.single('file'), importCsv);
