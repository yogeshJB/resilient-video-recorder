# Resilient Video Recording Application

A full-stack application designed to record Camera & Microphone input in the browser and upload it reliably to a Node.js backend. This project emphasizes **network resilience**, **low-latency streaming**, and **user experience** under unstable conditions.

## 🚀 Key Features & Design Decisions

### 1. Resilient Chunked Uploads
The application splits the video recording into small "chunks" (blobs) and uploads them sequentially to the server.
*   **Why?**
    *   **Network Stability**: If a connection drops, we only lose the current small chunk, not the entire video.
    *   **Infinite Retry Logic**: If an upload fails due to network loss (offline), the app **pauses and retries indefinitely** until the connection returns. It does *not* discard data.
    *   **Low Memory Footprint**: The browser doesn't need to hold the entire video in RAM; it clears chunks as they are uploaded.

### 2. Stream-to-Disk Backend
The backend receives these chunks and appends them immediately to a file on the disk.
*   **Why?**
    *   **Scalability**: We avoid buffering entire files in the server's RAM. We can handle uploads of effectively infinite size (limited only by disk space).
    *   **Crash Recovery**: If the server crashes mid-upload, the bytes received so far are safe on disk.

### 3. Optimized Chunk Frequency (5 Seconds)
The recording is sliced every 5 seconds.
*   **Why?**
    *   **Reduced Overhead**: Initially attempted 1-second chunks, but this created too many HTTP requests (overhead from headers/handshakes). Moving to 5 seconds reduced server load by 80% while maintaining acceptable "live" saving behavior.

### 4. Granular Permission Handling
The UI explicitly checks and shows the status of **Camera** and **Microphone** permissions separately.
*   **Why?**
    *   **UX**: Browsers handle permissions differently. Users need clear feedback on *which* device is blocked so they can fix it (e.g., "Camera is allowed but Mic is blocked").

### 5. Secure Context (HTTPS) for Local IP Access
The Frontend uses a self-signed certificate to serve over HTTPS (`https://192.168.x.x`).
*   **Why?**
    *   **Browser Security**: Modern browsers (Chrome, Safari) **block** `getUserMedia` (Camera access) on insecure HTTP origins unless it is `localhost`. To test on mobile devices or other computers on the network via IP, HTTPS is mandatory.

### 6. Network Awareness (Toasts)
The app provides real-time feedback using Toast notifications (`react-hot-toast`).
*   **Why?**
    *   **Confidence**: Users need to know if their video is safe.
    *   **Feedback**: Events like "You are Offline" or "Network Unstable" appear instantly so the user knows why uploads might be pending.

---

## 🛠 Tech Stack

*   **Frontend**: React (Vite), TypeScript
*   **Backend**: Node.js, Express (Available in both **JavaScript** and **TypeScript**)
*   **Tools**: `react-hot-toast` (Notifications), `concurrently` (Dev workflow), `fs-extra` (File ops)

## 🏃‍♂️ How to Run

### 1. Start the Backend
You can run either the JavaScript or TypeScript backend. They are functionally identical.

**JavaScript Backend (Port 5000) - DEFAULT**
```bash
cd backend-js
npm start
```

**TypeScript Backend (Port 3000)**
```bash
cd backend
npm run dev
```

### 2. Start the Frontend
The frontend proxy is configured for Port 5000 (JS Backend) by default.

```bash
cd frontend
npm run dev
```
*   Access via **HTTPS**: `https://localhost:5174` or `https://<YOUR_IP>:5174`
*   Accept the self-signed certificate warning.

---

## 📂 Project Structure

*   `frontend/`: React application.
    *   `src/hooks/useCameraRecorder.ts`: Core logic for `MediaRecorder` and state.
    *   `src/utils/uploader.ts`: Resilient upload queue, retries, and network error handling.
*   `backend-js/`: Plain JavaScript implementation of the backend (ES Modules).
*   `backend/`: TypeScript implementation of the backend.
