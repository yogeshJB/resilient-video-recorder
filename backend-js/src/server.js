import express from 'express';
import cors from 'cors';
import path from 'path';
import { fileURLToPath } from 'url';
import { handleUploadStart, handleUploadChunk, handleUploadFinish } from './uploadHandler.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
const PORT = 5000;

app.use(cors());
app.use(express.json());

// Serve uploads
const UPLOAD_DIR = path.join(__dirname, '../uploads');

// Ensure upload directory exists on startup
import fs from 'fs-extra';
fs.ensureDirSync(UPLOAD_DIR);

app.use('/uploads', express.static(UPLOAD_DIR));

// Routes
app.get('/health', (req, res) => res.send('Backend is running!'));// Routes
app.get('/health', (req, res) => res.send('Backend is running!'));
app.post('/api/upload/start', handleUploadStart);
app.post('/api/upload/chunk/:fileName', handleUploadChunk);
app.post('/api/upload/finish', handleUploadFinish);

app.listen(PORT, () => {
    console.log(`JavaScript Server running on http://localhost:${PORT}`);
});
