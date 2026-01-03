import { useRef, useEffect } from 'react';
import { useCameraRecorder } from './hooks/useCameraRecorder';
import toast, { Toaster } from 'react-hot-toast';
import './App.css';

function App() {
  const {
    status, error, startRecording, stopRecording, mediaStream,
    permissionGranted, getPermission, hasVideo, hasAudio, duration, uploadWarning, uploadedVideoUrl
  } = useCameraRecorder();

  useEffect(() => {
    const handleOnline = () => {
      toast.success('Back Online!', { id: 'network-status' });
    };
    const handleOffline = () => {
      toast.error('You are Offline. Check connection.', { id: 'network-status', duration: 4000 });
    };

    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);

    return () => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
    };
  }, []);

  // Show upload warning as toast when it appears
  useEffect(() => {
    if (uploadWarning) {
      toast.loading(uploadWarning, { id: 'upload-warning' });
    } else {
      toast.dismiss('upload-warning');
    }
  }, [uploadWarning]);

  const formatTime = (seconds: number) => {
    const mins = Math.floor(seconds / 60);
    const secs = seconds % 60;
    return `${mins}:${secs.toString().padStart(2, '0')}`;
  };

  const videoRef = useRef<HTMLVideoElement>(null);

  useEffect(() => {
    if (videoRef.current && mediaStream) {
      videoRef.current.srcObject = mediaStream;
    }
  }, [mediaStream]);

  return (
    <div className="container">
      <Toaster position="top-right" />
      <h1>Video Recorder</h1>

      {/* Permission Status Indicators */}
      <div className="permissions">
        <span className={hasVideo ? "perm-granted" : "perm-denied"}>
          📷 Camera: {hasVideo ? "Allowed" : "Not Allowed"}
        </span>
        <span className={hasAudio ? "perm-granted" : "perm-denied"}>
          🎙️ Microphone: {hasAudio ? "Allowed" : "Not Allowed"}
        </span>
      </div>

      <div className="card">
        {error && <div className="error">
          <p>{error}</p>
          <button className="btn" onClick={getPermission}>Try Again / Grant Permission</button>
        </div>}

        {status === 'completed' && (
          <div className="success-message">
            ✅ Video Submitted Successfully!
            {uploadedVideoUrl && (
              <div className="final-preview">
                <h3>Your Recording:</h3>
                <video src={uploadedVideoUrl} controls className="preview-video" />
              </div>
            )}
            <button className="btn" onClick={() => window.location.reload()}>Record Another</button>
          </div>
        )}

        {/* Preview Area */}
        <div className="video-preview">
          {mediaStream ? (
            <video
              autoPlay
              muted
              playsInline
              ref={videoRef}
            />
          ) : (
            <div className="placeholder">
              {permissionGranted ? "Loading camera..." : "Waiting for camera permission..."}
            </div>
          )}
        </div>

        <div className="controls">
          {permissionGranted && status !== 'completed' && (
            status !== 'recording' ? (
              <button onClick={startRecording} className="btn start" disabled={!mediaStream || status === 'uploading'}>
                {status === 'uploading' ? 'Finalizing Upload...' : 'Start Recording'}
              </button>
            ) : (
              <button onClick={stopRecording} className="btn stop">
                Stop Recording ({formatTime(duration)})
              </button>
            )
          )}
        </div>

        {status === 'recording' && <div className="status">🔴 Recording in progress... {formatTime(duration)}</div>}
        {status === 'uploading' && <div className="status">⏳ Finalizing upload...</div>}
      </div>
    </div>
  );
}

export default App;
