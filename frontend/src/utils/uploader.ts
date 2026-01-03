
interface NetworkInformation extends EventTarget {
    readonly effectiveType?: 'slow-2g' | '2g' | '3g' | '4g';
    readonly rtt?: number;
    readonly downlink?: number;
    onchange?: (this: NetworkInformation, ev: Event) => void;
}

export class ChunkUploader {
    private fileId: string;
    private queue: Blob[] = [];
    private isUploading = false;
    private uploadUrl = '/api/upload';
    private isOnline = navigator.onLine;

    public onProgress: ((uploaded: number) => void) | null = null;
    public onError: ((err: Error) => void) | null = null;
    public onComplete: ((fileUrl: string) => void) | null = null;
    public onChunkUploaded: ((pending: number) => void) | null = null;

    constructor(fileId: string) {
        this.fileId = fileId;
        this.initNetworkListeners();
    }

    private initNetworkListeners() {
        window.addEventListener('online', () => {
            console.log('Uploader: Network restored, resuming queue...');
            this.isOnline = true;
            this.processQueue();
        });
        window.addEventListener('offline', () => {
            console.warn('Uploader: Network lost, pausing queue...');
            this.isOnline = false;
        });


        const nav = navigator as unknown as { connection?: NetworkInformation };
        const connection = nav.connection;
        if (connection && connection.addEventListener) {
            connection.addEventListener('change', () => {
                console.log(`Uploader: Network quality changed to ${connection.effectiveType}`);
            });
        }
    }

    private getNetworkSettings() {
        const nav = navigator as unknown as { connection?: NetworkInformation };
        const connection = nav.connection;
        const type = connection?.effectiveType || '4g';

        switch (type) {
            case 'slow-2g':
            case '2g':
                return { timeout: 45000, retryDelay: 10000 };
            case '3g':
                return { timeout: 25000, retryDelay: 5000 };
            default:
                return { timeout: 15000, retryDelay: 2000 };
        }
    }

    async start(mimeType: string) {
        try {
            const response = await fetch(`${this.uploadUrl}/start`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ fileName: this.fileId, mimeType }),
            });
            if (!response.ok) throw new Error(`Failed to start upload: ${response.status}`);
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
        if (this.isUploading || !this.isOnline) return;

        this.isUploading = true;

        while (this.queue.length > 0 && this.isOnline) {
            const chunk = this.queue[0];
            try {
                await this.uploadChunkWithRetry(chunk);
                this.queue.shift();
                if (this.onChunkUploaded) this.onChunkUploaded(this.queue.length);
            } catch (err: unknown) {
                const error = err as Error;
                if (!this.isOnline) {
                    console.log('Upload paused due to offline status');
                    break;
                }

                console.error('Upload failed', error);
                if (error.message.includes('Permanent')) {
                    if (this.onError) this.onError(error);
                    this.queue.shift();
                    continue;
                }

                if (this.onError) this.onError(error);

                const { retryDelay } = this.getNetworkSettings();
                await new Promise(r => setTimeout(r, retryDelay));
            }
        }

        this.isUploading = false;
    }

    private async uploadChunkWithRetry(chunk: Blob, retries = 3): Promise<void> {
        for (let i = 0; i < retries; i++) {
            if (!this.isOnline) throw new Error('Network offline during retry');

            const { timeout, retryDelay } = this.getNetworkSettings();

            try {
                const controller = new AbortController();
                const timeoutId = setTimeout(() => controller.abort(), timeout);

                const response = await fetch(`${this.uploadUrl}/chunk/${this.fileId}`, {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/octet-stream' },
                    body: chunk,
                    signal: controller.signal
                });
                clearTimeout(timeoutId);

                if (!response.ok) {
                    if (response.status >= 400 && response.status < 500) {
                        throw new Error(`Permanent upload failure: ${response.status}`);
                    }
                    throw new Error(`Chunk upload failed: ${response.status}`);
                }
                return;
            } catch (err: any) {
                if (!this.isOnline || (err instanceof Error && err.name === 'AbortError')) {
                    throw new Error('Network interruption or timeout');
                }

                const error = err as Error;
                const isPermanent = error.message.includes('Permanent');
                if (isPermanent) throw error;

                if (i === retries - 1) throw error;

                // Adaptive delay: base delay * (i + 1)
                await new Promise(r => setTimeout(r, retryDelay * (i + 1)));
            }
        }
    }

    async finish() {
        while (this.queue.length > 0 || this.isUploading) {
            await new Promise(r => setTimeout(r, 1000));
        }

        try {
            const response = await fetch(`${this.uploadUrl}/finish`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ fileName: this.fileId }),
            });
            if (!response.ok) throw new Error('Finish failed');
            if (this.onComplete) {
                const fileUrl = `/uploads/${this.fileId}`;
                this.onComplete(fileUrl);
            }
        } catch (err: unknown) {
            const error = err as Error;
            if (this.onError) this.onError(error);
        }
    }
}
