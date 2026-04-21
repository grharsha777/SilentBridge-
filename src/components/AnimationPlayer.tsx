'use client';
import { useState, useEffect, useRef } from 'react';
import type { GlossToken } from '@/lib/types';
import styles from './AnimationPlayer.module.css';

interface Props {
  sequence: GlossToken[];
}

type Frame = 
  | { type: 'sign'; gloss: string; tokenIdx: number }
  | { type: 'spell'; char: string; tokenIdx: number };

export default function AnimationPlayer({ sequence }: Props) {
  const [isPlaying, setIsPlaying] = useState(false);
  const [frameIdx, setFrameIdx] = useState(0);
  const [frames, setFrames] = useState<Frame[]>([]);
  
  // Build timeline when sequence changes
  useEffect(() => {
    const newFrames: Frame[] = [];
    sequence.forEach((tok, i) => {
      if (tok.coverageType === 'fingerspell' && tok.fingerspell) {
        tok.fingerspell.forEach(char => {
          newFrames.push({ type: 'spell', char, tokenIdx: i });
        });
      } else {
        newFrames.push({ type: 'sign', gloss: tok.gloss, tokenIdx: i });
      }
    });
    setFrames(newFrames);
    setFrameIdx(0);
    setIsPlaying(true);
  }, [sequence]);

  // Player clock
  useEffect(() => {
    if (!isPlaying || frames.length === 0) return;
    if (frameIdx >= frames.length) {
      setIsPlaying(false);
      return;
    }

    const currentFrame = frames[frameIdx];
    const durationMs = currentFrame.type === 'spell' ? 400 : 1200;

    const timer = setTimeout(() => {
      setFrameIdx(prev => prev + 1);
    }, durationMs);

    return () => clearTimeout(timer);
  }, [isPlaying, frameIdx, frames]);

  const replay = () => {
    setFrameIdx(0);
    setIsPlaying(true);
  };

  if (frames.length === 0) return null;

  const current = frameIdx < frames.length ? frames[frameIdx] : frames[frames.length - 1];

  return (
    <div className={styles.playerWrap}>
      <div className={styles.screen}>
        {/* Render current frame prominently */}
        <div className={styles.frameDisplay}>
          {current.type === 'spell' ? (
            <div className={styles.spellBox}>
              <span className={styles.spellLabel}>FINGERSPELL</span>
              <span className={styles.spellChar}>{current.char}</span>
            </div>
          ) : (
            <div className={styles.signBox}>
              <span className={styles.signLabel}>ISL SIGN</span>
              <span className={styles.signGloss}>{current.gloss}</span>
            </div>
          )}
        </div>
      </div>

      <div className={styles.controls}>
        <button 
          onClick={isPlaying ? () => setIsPlaying(false) : () => setIsPlaying(true)}
          className={styles.playBtn}
          disabled={frameIdx >= frames.length}
        >
          {isPlaying ? '⏸ Pause' : '▶ Play'}
        </button>
        <button onClick={replay} className={styles.playBtn}>
          ↺ Replay
        </button>
        
        {/* Timeline progress */}
        <div className={styles.progressWrap}>
          {frames.map((f, i) => {
            const isActive = i === frameIdx;
            const isPast = i < frameIdx;
            return (
              <div 
                key={i} 
                className={`${styles.trackNode} ${isActive ? styles.activeNode : ''} ${isPast ? styles.pastNode : ''}`}
                style={{ flex: f.type === 'spell' ? 1 : 3 }} 
              />
            );
          })}
        </div>
      </div>
    </div>
  );
}
