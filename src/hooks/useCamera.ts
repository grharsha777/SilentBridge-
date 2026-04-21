import { useState, useEffect, useRef, useCallback } from 'react';

/**
 * useCamera — Proper camera lifecycle management.
 * Fixes: stale closure cleanup, srcObject clearing, track stopping.
 */
export function useCamera() {
  const [stream, setStream] = useState<MediaStream | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [isStarting, setIsStarting] = useState(false);
  const videoRef = useRef<HTMLVideoElement>(null);
  const streamRef = useRef<MediaStream | null>(null);

  const startCam = useCallback(async () => {
    if (isStarting || streamRef.current) return;
    setIsStarting(true);
    setError(null);

    try {
      const s = await navigator.mediaDevices.getUserMedia({
        video: {
          width: { ideal: 1280 },
          height: { ideal: 720 },
          facingMode: 'user',
          frameRate: { ideal: 30 },
        },
      });
      streamRef.current = s;
      setStream(s);
    } catch (err) {
      console.error('Camera error:', err);
      const msg = err instanceof DOMException
        ? err.name === 'NotAllowedError'
          ? 'Camera access denied. Please allow camera permissions.'
          : err.name === 'NotFoundError'
            ? 'No camera found on this device.'
            : `Camera error: ${err.message}`
        : 'Camera access failed. Please check permissions.';
      setError(msg);
    } finally {
      setIsStarting(false);
    }
  }, [isStarting]);

  const stopCam = useCallback(() => {
    const currentStream = streamRef.current;
    if (currentStream) {
      currentStream.getTracks().forEach(t => {
        t.stop();
        currentStream.removeTrack(t);
      });
    }
    streamRef.current = null;
    setStream(null);

    // Clear video element srcObject
    if (videoRef.current) {
      videoRef.current.srcObject = null;
    }
  }, []);

  // Attach stream to video element
  useEffect(() => {
    if (videoRef.current && stream) {
      videoRef.current.srcObject = stream;
    }
  }, [stream]);

  // Cleanup on unmount — use ref to avoid stale closure
  useEffect(() => {
    return () => {
      const currentStream = streamRef.current;
      if (currentStream) {
        currentStream.getTracks().forEach(t => t.stop());
        streamRef.current = null;
      }
    };
  }, []);

  return { stream, error, isStarting, videoRef, startCam, stopCam };
}
