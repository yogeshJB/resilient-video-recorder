import { useState, useRef, useEffect, useCallback } from 'react';
import { ChunkUploader } from '../utils/uploader';

export const useCameraRecorder = () => {
    // Status: idle -> recording -> uploading -> completed
    const [status, setStatus] = useState<'idle' | 'recording' | 'uploading' | 'completed'>('idle');
    const [error, setError] = useState<string | null>(null);

    // Media State
    const [mediaStream, setMediaStream] = useState<MediaStream | null>(null);
    const [permissionGranted, setPermissionGranted] = useState(false);
    const [hasVideo, setHasVideo] = useState(false);
    const [hasAudio, setHasAudio] = useState(false);

    // Timer
    const [duration, setDuration] = useState(0);
    const [uploadWarning, setUploadWarning] = useState<string | null>(null);
    const [uploadedVideoUrl, setUploadedVideoUrl] = useState<string | null>(null);

    const mediaRecorderRef = useRef<MediaRecorder | null>(null);
    const uploaderRef = useRef<ChunkUploader | null>(null);
    const timerRef = useRef<any>(null);

    const getPermission = useCallback(async () => {
        setError(null);
        setUploadWarning(null); // Clear any stale warnings

        // Safety check for Secure Context
        if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
            setError(
                "Media Device API is not available. This is likely because you are on an insecure connection (HTTP) using an IP address. " +
                "Browsers require HTTPS or 'localhost' to access the Camera. " +
                "Try accessing via http://localhost:5175 or enable 'Insecure origins treated as secure' in chrome://flags."
            );
            return;
        }

        try {
            const stream = await navigator.mediaDevices.getUserMedia({
                video: true,
                audio: true
            });
            setMediaStream(stream);
            setPermissionGranted(true);
            setHasVideo(stream.getVideoTracks().length > 0);
            setHasAudio(stream.getAudioTracks().length > 0);
        } catch (err: any) {
            console.error("Error accessing media devices:", err);
            if (err.name === 'NotAllowedError' || err.name === 'PermissionDeniedError') {
                setError('Permission denied. Please allow proactive access to Camera/Microphone.');
            } else if (err.name === 'NotFoundError') {
                setError('No camera or microphone found.');
            } else {
                setError('Error accessing camera: ' + (err.message || 'Unknown error'));
            }
            setPermissionGranted(false);
        }
    }, []);

    // Request permissions on mount
    useEffect(() => {
        getPermission();
        return () => {
            stopTimer();
        };
    }, []);

    // Cleanup tracks when component truly unmounts
    useEffect(() => {
        return () => {
            if (mediaStream) {
                mediaStream.getTracks().forEach(track => track.stop());
            }
        };
    }, [mediaStream]);

    const startTimer = () => {
        setDuration(0);
        timerRef.current = setInterval(() => {
            setDuration(prev => prev + 1);
        }, 1000);
    };

    const stopTimer = () => {
        if (timerRef.current) {
            clearInterval(timerRef.current);
            timerRef.current = null;
        }
    };

    const startRecording = useCallback(async () => {
        if (!mediaStream) {
            setError('No media stream available to record.');
            return;
        }
        setError(null);
        setStatus('recording');
        startTimer();

        try {
            const mimeType = 'video/webm;codecs=vp9';
            const options = { mimeType };

            if (!MediaRecorder.isTypeSupported(mimeType)) {
                console.warn(`${mimeType} not supported, falling back to default`);
            }

            const recorder = new MediaRecorder(mediaStream, options);
            mediaRecorderRef.current = recorder;

            // Initialize Uploader
            const fileId = `camera-recording-${Date.now()}.webm`;
            const uploader = new ChunkUploader(fileId);
            uploaderRef.current = uploader;

            // Wire up callbacks
            uploader.onError = (err) => {
                console.warn("Upload hiccup:", err);
                setUploadWarning("⚠️ Network unstable. Retrying uploads in background...");
            };

            uploader.onChunkUploaded = (pending) => {
                if (pending === 0) {
                    setUploadWarning(null);
                } else {
                    setUploadWarning(`⚠️ Network glitch detected. ${pending} chunks pending... Resuming now.`);
                }
            };

            uploader.onComplete = (fileUrl) => {
                setUploadedVideoUrl(fileUrl);
            };

            await uploader.start(recorder.mimeType);

            recorder.ondataavailable = (event) => {
                if (event.data.size > 0) {
                    uploader.addChunk(event.data);
                }
            };

            recorder.onstop = async () => {
                stopTimer();
                setStatus('uploading');
                if (uploaderRef.current) {
                    await uploaderRef.current.finish();
                }
                setStatus('completed');
            };

            // Start recording with 5 second chunks to reduce server load
            // 1s is too aggressive for HTTP uploads (too many requests)
            // 5s offers a good balance between data safety and server performance
            recorder.start(5000);

        } catch (err: any) {
            console.error(err);
            stopTimer();
            setStatus('idle');
            setError('Failed to start recording: ' + (err.message || 'Unknown error'));
        }
    }, [mediaStream]);

    const stopRecording = useCallback(() => {
        if (mediaRecorderRef.current && mediaRecorderRef.current.state !== 'inactive') {
            mediaRecorderRef.current.stop();
        }
    }, []);

    return {
        status,
        error,
        startRecording,
        stopRecording,
        mediaStream,
        permissionGranted,
        getPermission,
        hasVideo,
        hasAudio,
        duration,
        uploadWarning,
        uploadedVideoUrl
    };
};
