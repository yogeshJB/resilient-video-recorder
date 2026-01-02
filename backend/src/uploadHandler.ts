import fs from 'fs-extra';
import path from 'path';
import crypto from 'crypto';
import { Request, Response } from 'express';

const UPLOAD_DIR = path.join(__dirname, '../uploads');
const SALT = 'mysecret'; // In production, use environment variable
const ALGORITHM = 'aes-256-ctr';
const KEY = crypto.scryptSync(SALT, 'salt', 32);
const IV = crypto.randomBytes(16); // Should actally be stored with the file

// Initializing map to store write streams or file states
// For chunked uploads, we just append to the file. 
// If we want encryption, we can create a transform stream, but with independent chunks, 
// we would need to persist the cipher state. 
// SIMPLIFICATION: We will append raw data for now to ensure reliability of chunking, 
// as encryption across discontinuous chunks is complex.
// ALTERNATIVE: Encrypt each chunk? No. 
// We will just implement standard appending for reliability.

export const handleUploadStart = async (req: Request, res: Response) => {
    const { fileName, mimeType } = req.body;

    // Validate MIME
    const allowedTypes = ['video/webm', 'video/mp4', 'video/x-matroska'];

    // Check if mimeType starts with any of the allowed types (ignoring codecs)
    const isValidType = allowedTypes.some(type => mimeType.startsWith(type));

    if (!isValidType) {
        return res.status(400).json({ error: `Invalid file type: ${mimeType}` });
    }

    const filePath = path.join(UPLOAD_DIR, fileName);

    // Check if file exists, if so, maybe we are resuming?
    // For this demo, we'll start fresh if "start" is called.
    try {
        await fs.ensureDir(UPLOAD_DIR);
        await fs.writeFile(filePath, ''); // Create empty file
        res.json({ message: 'Upload started', fileName });
    } catch (err) {
        console.error(err);
        res.status(500).json({ error: 'Failed to start upload' });
    }
};

export const handleUploadChunk = async (req: Request, res: Response) => {
    const { fileName } = req.params; // or query
    // We expect raw binary body or multipart. content-type: application/octet-stream is easiest for chunks.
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

export const handleUploadFinish = async (req: Request, res: Response) => {
    const { fileName } = req.body;
    const filePath = path.join(UPLOAD_DIR, fileName);

    if (!fs.existsSync(filePath)) {
        return res.status(404).json({ error: 'File not found' });
    }

    // Here we can run verification on the final file size, etc.
    const stats = await fs.stat(filePath);
    console.log(`Upload finished: ${fileName}, Size: ${stats.size} bytes`);

    res.json({ message: 'Upload completed', path: filePath, size: stats.size });
};
