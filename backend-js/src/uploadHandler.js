import fs from 'fs-extra';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const UPLOAD_DIR = path.join(__dirname, '../uploads');

// Validate MIME
const allowedTypes = ['video/webm', 'video/mp4', 'video/x-matroska'];

export const handleUploadStart = async (req, res) => {
    const { fileName, mimeType } = req.body;

    // Check if mimeType starts with any of the allowed types (ignoring codecs)
    const isValidType = allowedTypes.some(type => mimeType.startsWith(type));

    if (!isValidType) {
        console.warn(`Blocked invalid mime-type: ${mimeType}`);
        return res.status(400).json({ error: `Invalid file type: ${mimeType}` });
    }

    const filePath = path.join(UPLOAD_DIR, fileName);

    try {
        // Ensure directory exists immediately before writing
        // This handles cases where the directory might have been deleted manually
        await fs.ensureDir(UPLOAD_DIR);

        await fs.writeFile(filePath, ''); // Create empty file
        res.json({ message: 'Upload started', fileName });
    } catch (err) {
        console.error('Start upload error:', err);
        res.status(500).json({ error: 'Failed to start upload' });
    }
};

export const handleUploadChunk = async (req, res) => {
    const { fileName } = req.params;
    const filePath = path.join(UPLOAD_DIR, fileName);

    if (!fs.existsSync(filePath)) {
        return res.status(404).json({ error: 'Upload session not found' });
    }

    const stream = fs.createWriteStream(filePath, { flags: 'a' });

    req.pipe(stream);

    req.on('end', () => {
        res.json({ message: 'Chunk received' });
    });

    req.on('error', (err) => {
        console.error('Chunk upload error:', err);
        res.status(500).json({ error: 'Chunk upload failed' });
    });
};

export const handleUploadFinish = async (req, res) => {
    const { fileName } = req.body;
    const filePath = path.join(UPLOAD_DIR, fileName);

    if (!fs.existsSync(filePath)) {
        return res.status(404).json({ error: 'File not found' });
    }

    try {
        const stats = await fs.stat(filePath);
        console.log(`Upload finished: ${fileName}, Size: ${stats.size} bytes`);
        res.json({ message: 'Upload completed', path: filePath, size: stats.size });
    } catch (err) {
        console.error('Finish upload error:', err);
        res.status(500).json({ error: 'Failed to finish upload' });
    }
};
