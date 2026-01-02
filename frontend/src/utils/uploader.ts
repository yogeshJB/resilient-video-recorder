
export class ChunkUploader {
    private fileId: string;
    private queue: Blob[] = [];
    private isUploading = false;
    // Use relative path so it goes through Vite Proxy (HTTPS -> HTTP)
    private uploadUrl = '/api/upload';
    public onProgress: ((uploaded: number) => void) | null = null;
    public onError: ((err: Error) => void) | null = null;
    public onComplete: (() => void) | null = null;
    public onChunkUploaded: (() => void) | null = null;

    constructor(fileId: string) {
        this.fileId = fileId;
    }

    async start(mimeType: string) {
        try {
            console.log(`URL is: ${this.uploadUrl}/start`)
            const response = await fetch(`${this.uploadUrl}/start`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ fileName: this.fileId, mimeType }),
            });
            if (!response.ok) throw new Error(`Failed to start upload: ${response.status} ${response.statusText}`);
        } catch (err) {
            if (this.onError) this.onError(err as Error);
            throw err;
        }
    }

    addChunk(chunk: Blob) {
        this.queue.push(chunk);
        this.processQueue();
    }

    private async processQueue() {
        if (this.isUploading) return;

        this.isUploading = true;

        while (this.queue.length > 0) {
            const chunk = this.queue[0]; // Peek
            try {
                await this.uploadChunkWithRetry(chunk);
                this.queue.shift(); // Remove only after success
                if (this.onChunkUploaded) this.onChunkUploaded();
            } catch (err: any) {
                console.error('Upload failed after retries', err);

                // If permanent error, we must give up on this chunk to avoid infinite loop
                if (err.message.includes('Permanent')) {
                    if (this.onError) this.onError(err);
                    this.queue.shift(); // Drop the bad chunk
                    // We continue to next chunk? Or stop everything? 
                    // For now, drop and try next to allow "partial" recovery if possible, 
                    // or the user will see error and stop.
                    continue;
                }

                // If network fails, we wait and try again (Infinite retry as per requirement)
                // We do NOT remove from queue.
                if (this.onError) this.onError(err as Error);

                // Wait 5 seconds before retrying the SAME chunk
                await new Promise(r => setTimeout(r, 5000));
            }
        }

        this.isUploading = false;
    }

    private async uploadChunkWithRetry(chunk: Blob, retries = 3): Promise<void> {
        for (let i = 0; i < retries; i++) {
            try {
                const controller = new AbortController();
                const timeoutId = setTimeout(() => controller.abort(), 10000); // 10s timeout

                const response = await fetch(`${this.uploadUrl}/chunk/${this.fileId}`, {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/octet-stream' },
                    body: chunk,
                    signal: controller.signal
                });
                clearTimeout(timeoutId);

                if (!response.ok) {
                    if (response.status >= 400 && response.status < 500) {
                        // Client error (e.g. 400 Bad Request). Do NOT retry.
                        throw new Error(`Permanent upload failure: ${response.status}`);
                    }
                    throw new Error(`Chunk upload failed: ${response.status}`);
                }
                return;
            } catch (err: any) {
                const isPermanent = err.message.includes('Permanent');
                if (isPermanent) throw err; // Re-throw immediately

                console.warn(`Retry ${i + 1}/${retries} failed`, err);
                if (i === retries - 1) throw err; // Throw on last retry

                await new Promise(r => setTimeout(r, 1000 * (i + 1)));
            }
        }
    }

    async finish() {
        // Wait for queue to empty
        while (this.queue.length > 0 || this.isUploading) {
            await new Promise(r => setTimeout(r, 500));
        }

        try {
            const response = await fetch(`${this.uploadUrl}/finish`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ fileName: this.fileId }),
            });
            if (!response.ok) throw new Error('Finish failed');
            if (this.onComplete) this.onComplete();
        } catch (err) {
            if (this.onError) this.onError(err as Error);
        }
    }
}
