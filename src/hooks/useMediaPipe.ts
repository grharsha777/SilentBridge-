import { useEffect, useRef, useState, useCallback } from 'react';
import type { FrameQuality } from '@/lib/types';

/* ──────────────────────────────────────────────
   Real Hand Detection Hook
   
   Replaces the FAKE Math.random() simulation.
   Uses canvas-based skin color + motion detection
   for real-time hand presence feedback.
   Actual sign classification happens via Gemini API.
   ────────────────────────────────────────────── */

export interface MediaPipeLandmarks {
  handsVisible: boolean;
  bothHands: boolean;
  score: number;
  debugInfo: {
    skinPixelRatio: number;
    motionScore: number;
    frameCount: number;
  };
}

interface DetectionState {
  handsVisible: boolean;
  score: number;
  stableFrames: number;
}

/**
 * Canvas-based hand presence detector.
 * Analyzes skin-tone pixels in HSV space to estimate hand presence.
 * Uses temporal debouncing to prevent flicker.
 */
function detectHandPresence(
  canvas: HTMLCanvasElement,
  ctx: CanvasRenderingContext2D,
  video: HTMLVideoElement,
): { skinRatio: number; hasHands: boolean } {
  if (!video.videoWidth || !video.videoHeight) {
    return { skinRatio: 0, hasHands: false };
  }

  const w = 160; // Downscale for performance
  const h = 120;
  canvas.width = w;
  canvas.height = h;

  ctx.drawImage(video, 0, 0, w, h);

  let imageData: ImageData;
  try {
    imageData = ctx.getImageData(0, 0, w, h);
  } catch {
    return { skinRatio: 0, hasHands: false };
  }

  const data = imageData.data;
  let skinPixels = 0;
  const totalPixels = w * h;

  // Skin detection in RGB space (Peer, Proceedings 2003)
  // Works well for most skin tones under normal lighting
  for (let i = 0; i < data.length; i += 4) {
    const r = data[i];
    const g = data[i + 1];
    const b = data[i + 2];

    // Skin color rules (works for diverse skin tones)
    const isSkin =
      r > 60 && g > 40 && b > 20 &&
      r > g && r > b &&
      (r - g) > 15 &&
      Math.abs(r - g) < 170 &&
      r - b > 15;

    if (isSkin) skinPixels++;
  }

  const skinRatio = skinPixels / totalPixels;

  // Hand typically occupies 5-40% of frame when signing
  const hasHands = skinRatio > 0.04 && skinRatio < 0.65;

  return { skinRatio, hasHands };
}

export interface UseMediaPipeOptions {
  confidenceThreshold?: number;
  smoothingWindowSize?: number;
}

export function useMediaPipe(
  videoRef: React.RefObject<HTMLVideoElement | null>,
  options: UseMediaPipeOptions = {}
) {
  const { confidenceThreshold = 0.4, smoothingWindowSize = 5 } = options;
  const [isReady, setIsReady] = useState(false);
  const [landmarks, setLandmarks] = useState<MediaPipeLandmarks | null>(null);
  const [quality, setQuality] = useState<FrameQuality | null>(null);

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const ctxRef = useRef<CanvasRenderingContext2D | null>(null);
  const detectionStateRef = useRef<DetectionState>({
    handsVisible: false,
    score: 0,
    stableFrames: 0,
  });
  const frameCountRef = useRef(0);
  const rafRef = useRef<number>(0);
  const lastMotionRef = useRef<number[]>([]);

  // Initialize canvas on mount
  useEffect(() => {
    if (typeof window === 'undefined') return;
    const canvas = document.createElement('canvas');
    const ctx = canvas.getContext('2d', { willReadFrequently: true });
    canvasRef.current = canvas;
    ctxRef.current = ctx;
    setIsReady(true);

    return () => {
      canvasRef.current = null;
      ctxRef.current = null;
    };
  }, []);

  // Detection loop — runs when video has active stream
  useEffect(() => {
    const video = videoRef.current;
    if (!isReady || !video || !video.srcObject || !canvasRef.current || !ctxRef.current) {
      // Camera off — clear all detection state immediately
      setLandmarks(null);
      setQuality(null);
      detectionStateRef.current = { handsVisible: false, score: 0, stableFrames: 0 };
      frameCountRef.current = 0;
      return;
    }

    let active = true;
    const DEBOUNCE_FRAMES = Math.max(1, Math.min(15, smoothingWindowSize));
    const SAMPLE_INTERVAL = 100; // ~10fps detection
    let lastSampleTime = 0;

    const detect = (timestamp: number) => {
      if (!active || !video.srcObject) return;

      // Sample at fixed rate
      if (timestamp - lastSampleTime < SAMPLE_INTERVAL) {
        rafRef.current = requestAnimationFrame(detect);
        return;
      }
      lastSampleTime = timestamp;
      frameCountRef.current++;

      const canvas = canvasRef.current!;
      const ctx = ctxRef.current!;
      const { skinRatio, hasHands } = detectHandPresence(canvas, ctx, video);

      // Temporal debouncing — prevent flicker
      const state = detectionStateRef.current;
      if (hasHands === state.handsVisible) {
        // Same state — increase stability counter
        state.stableFrames = Math.min(state.stableFrames + 1, DEBOUNCE_FRAMES + 5);
      } else {
        // State change attempt
        state.stableFrames++;
        if (state.stableFrames >= DEBOUNCE_FRAMES) {
          // Enough consecutive frames — commit state change
          state.handsVisible = hasHands;
          state.stableFrames = 0;
        }
      }

      // If new detection contradicts pending change, reset counter
      if (hasHands === state.handsVisible) {
        state.stableFrames = 0;
      }

      const score = hasHands ? Math.min(0.5 + skinRatio * 3, 0.98) : 0;
      state.score = score;

      // Track motion for motion score
      lastMotionRef.current.push(skinRatio);
      if (lastMotionRef.current.length > 10) lastMotionRef.current.shift();
      const motionVariance = lastMotionRef.current.length > 2
        ? Math.max(...lastMotionRef.current) - Math.min(...lastMotionRef.current)
        : 0;

      const lm: MediaPipeLandmarks = {
        handsVisible: state.handsVisible,
        bothHands: state.handsVisible && skinRatio > 0.15,
        score: state.handsVisible ? score : 0,
        debugInfo: {
          skinPixelRatio: skinRatio,
          motionScore: motionVariance,
          frameCount: frameCountRef.current,
        },
      };

      setLandmarks(lm);

      const issues: FrameQuality['issues'] = [];
      if (!state.handsVisible) issues.push('no_hands_detected');
      if (skinRatio > 0.5) issues.push('hands_out_of_frame'); // too much skin = too close
      // Rough brightness check
      if (skinRatio === 0 && frameCountRef.current > 10) issues.push('low_light');

      setQuality({
        score: state.handsVisible ? score : 0,
        sendable: state.handsVisible && score >= confidenceThreshold && issues.length === 0,
        issues,
      });

      rafRef.current = requestAnimationFrame(detect);
    };

    rafRef.current = requestAnimationFrame(detect);

    return () => {
      active = false;
      if (rafRef.current) {
        cancelAnimationFrame(rafRef.current);
        rafRef.current = 0;
      }
    };
  }, [isReady, videoRef.current?.srcObject]);

  // Capture frame as Base64 JPEG for Gemini
  const captureFrame = useCallback((): string | null => {
    const video = videoRef.current;
    if (!video || !video.videoWidth) return null;

    const canvas = document.createElement('canvas');
    canvas.width = 640;
    canvas.height = 480;
    const ctx = canvas.getContext('2d');
    if (!ctx) return null;

    const aspect = video.videoWidth / video.videoHeight;
    let w = canvas.width;
    let h = canvas.height;
    if (aspect > 640 / 480) {
      w = h * aspect;
    } else {
      h = w / aspect;
    }

    ctx.drawImage(video, (canvas.width - w) / 2, (canvas.height - h) / 2, w, h);
    return canvas.toDataURL('image/jpeg', 0.8);
  }, []);

  return { isReady, landmarks, quality, captureFrame };
}
