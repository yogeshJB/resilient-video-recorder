# Screen Recorder Frontend

This is the React endpoint for the Screen Recording application.

## Prerequisites
- Node.js (v16+ for development, v18+ recommended)
- npm

## Setup
1. Install dependencies:
   ```bash
   npm install
   ```

## Running the App
Start the development server:
```bash
npm run dev
```
The application will be available at `http://localhost:5173`.

## Features
- **Screen Capture**: Uses `MediaRecorder` API.
- **Chunked Uploads**: Sends video data in 1MB chunks to the backend.
- **Retry Logic**: Automatically retries failed chunk uploads.

## Usage
1. Click **Start Recording**.
2. Grant permissions for Screen and Microphone.
3. Recording starts immediately.
4. Click **Stop Recording** to finish.
