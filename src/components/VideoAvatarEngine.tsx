'use client';
import { useState, useEffect, useRef, useCallback } from 'react';
import type { GlossToken } from '@/lib/types';
import styles from './VideoAvatarEngine.module.css';

interface Props {
  sequence: GlossToken[];
  animationSpeed?: number;
  smoothTransitions?: boolean;
}

interface RenderNode {
  type: 'video' | 'svg' | 'spell';
  gloss?: string;
  char?: string;
  videoUrl?: string | null;
  coverageType?: string;
  id: string;
  isDriveAsset?: boolean;
}

function isDriveUrl(url: string | null | undefined): boolean {
  if (!url) return false;
  // Match our local proxy URL or original drive URLs
  return (
    url.includes('/api/proxy-video') ||
    url.includes('drive.google.com') ||
    url.includes('googleapis.com')
  );
}

function isSvgAsset(url: string | null | undefined): boolean {
  if (!url) return false;
  // Proxy URLs are videos, not SVGs
  if (url.includes('/api/proxy-video')) return false;
  return url.endsWith('.svg');
}

export default function VideoAvatarEngine({ sequence, animationSpeed = 1.0, smoothTransitions = true }: Props) {
  const [isPlaying, setIsPlaying] = useState(false);
  const [nodeIdx, setNodeIdx] = useState(0);
  const [nodes, setNodes] = useState<RenderNode[]>([]);
  const [loadedNodes, setLoadedNodes] = useState<Record<string, boolean>>({});
  const [failedNodes, setFailedNodes] = useState<Record<string, boolean>>({});
  const [prefersReducedMotion, setPrefersReducedMotion] = useState(false);
  const [transitioning, setTransitioning] = useState(false);
  const videoElRef = useRef<HTMLVideoElement | null>(null);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const mq = window.matchMedia('(prefers-reduced-motion: reduce)');
    const applyPreference = () => setPrefersReducedMotion(mq.matches);
    applyPreference();
    mq.addEventListener('change', applyPreference);
    return () => mq.removeEventListener('change', applyPreference);
  }, []);

  // Build rendering timeline
  useEffect(() => {
    const newNodes: RenderNode[] = [];
    sequence.forEach((tok, i) => {
      if (tok.coverageType === 'fingerspell' && tok.fingerspell) {
        tok.fingerspell.forEach((char, charIdx) => {
          newNodes.push({ type: 'spell', char, id: `spell-${i}-${charIdx}`, coverageType: 'fingerspell' });
        });
      } else {
        const driveAsset = isDriveUrl(tok.videoUrl);
        const svgAsset = isSvgAsset(tok.videoUrl);
        newNodes.push({
          type: driveAsset ? 'video' : svgAsset ? 'svg' : 'video',
          gloss: tok.gloss,
          videoUrl: tok.videoUrl,
          coverageType: tok.coverageType,
          id: `${driveAsset ? 'drv' : svgAsset ? 'svg' : 'vid'}-${i}`,
          isDriveAsset: driveAsset,
        });
      }
    });
    setNodes(newNodes);
    setLoadedNodes({});
    setFailedNodes({});
    setNodeIdx(0);
    setIsPlaying(newNodes.length > 0 && !prefersReducedMotion);
  }, [sequence, prefersReducedMotion]);

  // Preload SVG image assets only (not drive videos — those load lazily via <video>)
  useEffect(() => {
    if (typeof window === 'undefined' || nodes.length === 0) return;
    let cancelled = false;
    const preloaders: HTMLImageElement[] = [];

    nodes.forEach((node) => {
      if (node.type !== 'svg' || !node.videoUrl) return;
      const img = new window.Image();
      img.onload = () => { if (!cancelled) setLoadedNodes(prev => ({ ...prev, [node.id]: true })); };
      img.onerror = () => { if (!cancelled) setFailedNodes(prev => ({ ...prev, [node.id]: true })); };
      img.src = node.videoUrl;
      preloaders.push(img);
    });

    return () => {
      cancelled = true;
      preloaders.forEach(img => { img.onload = null; img.onerror = null; });
    };
  }, [nodes]);

  // For drive video nodes, we mark them loaded immediately (video element handles its own loading)
  // For SVG nodes, wait for img preload
  const isNodeReady = useCallback((node: RenderNode) => {
    if (node.type === 'spell') return true;
    if (node.isDriveAsset) return true; // <video> handles loading state natively
    if (node.type === 'svg') return !!loadedNodes[node.id] || !!failedNodes[node.id];
    return !!loadedNodes[node.id] || !!failedNodes[node.id];
  }, [loadedNodes, failedNodes]);

  // Sequencer loop
  useEffect(() => {
    if (!isPlaying || nodes.length === 0) return;
    if (nodeIdx >= nodes.length) {
      setIsPlaying(false);
      return;
    }

    const current = nodes[nodeIdx];

    // For drive video: rely on onEnded, not timer
    if (current.isDriveAsset && current.videoUrl) return;

    if (!isNodeReady(current)) return;

    const baseDuration = current.type === 'spell' ? 500 : 2000;
    const durationMs = Math.round(baseDuration / animationSpeed);

    const timer = setTimeout(() => {
      advance();
    }, durationMs);

    return () => clearTimeout(timer);
  }, [isPlaying, nodeIdx, nodes, loadedNodes, failedNodes, animationSpeed]);

  const advance = useCallback(() => {
    if (smoothTransitions) {
      setTransitioning(true);
      setTimeout(() => {
        setNodeIdx(prev => prev + 1);
        setTransitioning(false);
      }, 150);
    } else {
      setNodeIdx(prev => prev + 1);
    }
  }, [smoothTransitions]);

  // When switching to a drive video node, play it
  useEffect(() => {
    if (!isPlaying || nodes.length === 0 || nodeIdx >= nodes.length) return;
    const current = nodes[nodeIdx];
    if (!current.isDriveAsset || !videoElRef.current) return;
    // Reset and play
    videoElRef.current.currentTime = 0;
    videoElRef.current.play().catch(() => {});
  }, [isPlaying, nodeIdx, nodes]);

  const replay = () => {
    setNodeIdx(0);
    setIsPlaying(true);
    if (videoElRef.current) {
      videoElRef.current.currentTime = 0;
    }
  };

  const stepForward = () => {
    setNodeIdx(prev => Math.min(prev + 1, nodes.length - 1));
  };

  if (nodes.length === 0) return null;
  const current = nodeIdx < nodes.length ? nodes[nodeIdx] : nodes[nodes.length - 1];
  const isComplete = nodeIdx >= nodes.length;
  const currentFailed = !!failedNodes[current.id];

  return (
    <div className={styles.engineWrap}>
      {/* Fixed-size stage — never shrinks */}
      <div className={`${styles.stage} ${transitioning ? styles.stageTransition : ''}`}>

        {/* Drive video asset */}
        {current.type === 'video' && current.isDriveAsset && current.videoUrl && !currentFailed && (
          <div className={styles.avatarLayer}>
            <video
              ref={videoElRef}
              key={current.id}
              src={current.videoUrl}
              className={styles.avatarVideo}
              autoPlay
              muted={false}
              playsInline
              onEnded={() => { if (isPlaying) advance(); }}
              onError={() => setFailedNodes(prev => ({ ...prev, [current.id]: true }))}
            />
          </div>
        )}

        {/* SVG/image asset */}
        {current.type === 'svg' && current.videoUrl && !currentFailed && (
          <div className={styles.avatarLayer}>
            <img
              key={current.id}
              src={current.videoUrl}
              alt={`ISL sign: ${current.gloss}`}
              className={styles.avatarVideo}
              draggable={false}
              onLoad={() => setLoadedNodes(prev => ({ ...prev, [current.id]: true }))}
              onError={() => setFailedNodes(prev => ({ ...prev, [current.id]: true }))}
            />
            {!loadedNodes[current.id] && !failedNodes[current.id] && (
              <div className={styles.loadingLayer}>
                <span className={styles.spinner} />
                <span>Loading sign...</span>
              </div>
            )}
          </div>
        )}

        {/* Error — asset failed */}
        {(currentFailed || (current.type !== 'spell' && !current.videoUrl)) && current.type !== 'spell' && (
          <div className={styles.errorLayer}>
            <div className={styles.missingIcon}>{current.videoUrl ? '!' : '?'}</div>
            <div>
              {current.videoUrl
                ? <>Sign clip failed to load for <span className={styles.highlight}>{current.gloss}</span></>
                : <>No animation for <span className={styles.highlight}>{current.gloss}</span></>
              }
            </div>
            <div className={styles.fallbackCopy}>
              {current.videoUrl ? 'Asset missing — skipping to avoid fabricated output.' : 'This sign needs a validated ISL animation asset.'}
            </div>
          </div>
        )}

        {/* Fingerspell */}
        {current.type === 'spell' && (
          <div className={styles.spellLayer}>
            <div className={styles.spellLabel}>FINGERSPELLING</div>
            <div className={styles.spellChar}>{current.char}</div>
            <div className={styles.spellNote}>No ISL sign — spelling letter by letter</div>
          </div>
        )}
      </div>

      {/* Gloss label bar */}
      <div className={styles.glossBar}>
        <span className={styles.glossBarLabel}>
          {current.type === 'spell' ? `Fingerspell: ${current.char}` : current.gloss}
          {current.isDriveAsset && <span className={styles.assetBadge}>Video</span>}
          {current.type === 'svg' && <span className={styles.svgBadge}>SVG</span>}
          {current.type === 'spell' && <span className={styles.spellBadge}>Fingerspell</span>}
        </span>
        <span className={styles.glossBarProgress}>
          {Math.min(nodeIdx + 1, nodes.length)}/{nodes.length}
        </span>
      </div>

      {/* Controls */}
      <div className={styles.controls}>
        <button
          onClick={isPlaying ? () => setIsPlaying(false) : () => setIsPlaying(true)}
          className={styles.playBtn}
          disabled={isComplete}
        >
          {isPlaying ? '⏸ Pause' : '▶ Play'}
        </button>
        <button onClick={replay} className={styles.playBtn}>
          ↺ Replay
        </button>
        <button onClick={stepForward} className={styles.playBtn} disabled={nodeIdx >= nodes.length - 1}>
          ▸ Step
        </button>

        {/* Scrollable token timeline strip */}
        <div className={styles.timeline}>
          {nodes.map((n, i) => (
            <div
              key={n.id}
              className={`${styles.track} ${i === nodeIdx ? styles.trackActive : i < nodeIdx ? styles.trackDone : ''}`}
              title={n.type === 'spell' ? `Spell: ${n.char}` : n.gloss}
            />
          ))}
        </div>
      </div>

      {prefersReducedMotion && (
        <div className={styles.statusNote}>
          Reduced-motion mode detected. Autoplay is off.
        </div>
      )}
    </div>
  );
}
