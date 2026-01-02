# Screen Recorder Backend

This is the Node.js/Express backend for the Screen Recording application. It handles streaming video uploads.

## Prerequisites
- Node.js
- npm

## Setup
1. Install dependencies:
   ```bash
   npm install
   ```
2. Build (optional, if using plain JS):
   ```bash
   # Not strictly necessary as we use ts-node for development
   ```

## Running the Server
Start the server in development mode:
```bash
npm start
```
The server runs on `http://localhost:3000`.

## API Endpoints

### `POST /api/upload/start`
Starts a new upload session.
- **Body**: `{ fileName: string, mimeType: string }`

### `POST /api/upload/chunk/:fileName`
Uploads a chunk of binary data.
- **Headers**: `Content-Type: application/octet-stream`
- **Body**: Binary content

### `POST /api/upload/finish`
Finalizes the upload.
- **Body**: `{ fileName: string }`

## Storage
Uploaded files are saved to the `uploads/` directory in this folder.
