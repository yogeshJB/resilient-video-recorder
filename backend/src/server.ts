import express from 'express';
import cors from 'cors';
import path from 'path';
import { handleUploadStart, handleUploadChunk, handleUploadFinish } from './uploadHandler';

const app = express();
const PORT = 3000;

app.use(cors());
app.use(express.json()); // For JSON bodies (start/finish)

// Serve uploads for verification (optional)
app.use('/uploads', express.static(path.join(__dirname, '../uploads')));

// Routes
app.get('/health', (req, res) => res.send('Backend is running!'));

// 1. Start Upload (Metadata: filename, mimetype)
app.post('/api/upload/start', handleUploadStart);

// 2. Upload Chunk (Binary data)
// We use a param for filename to know where to append.
// We expect Content-Type: application/octet-stream
app.post('/api/upload/chunk/:fileName', handleUploadChunk);

// 3. Finish Upload (Verify Integrity/Cleanup)
app.post('/api/upload/finish', handleUploadFinish);

app.listen(PORT, () => {
    console.log(`Server running on http://localhost:${PORT}`);
});
