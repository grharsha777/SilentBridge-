/**
 * ISL Sign SVG Generator
 * 
 * Generates unique animated SVG avatars for each ISL sign.
 * Same dark/sharp avatar body, different hand poses per sign.
 * 
 * Run: node src/tools/generate-svgs.mjs
 */

import { writeFileSync, mkdirSync, existsSync } from 'fs';
import { join, dirname } from 'path';
import { fileURLToPath } from 'url';

const __dirname = dirname(fileURLToPath(import.meta.url));
const OUTPUT_DIR = join(__dirname, '..', '..', 'public', 'isl-signs');

if (!existsSync(OUTPUT_DIR)) mkdirSync(OUTPUT_DIR, { recursive: true });

// ── Hand pose definitions for each sign ──
// Format: { rightHand: {x,y,rotation,fingers}, leftHand?: {...}, bodyTilt?, headTilt?, animation? }
const SIGN_POSES = {
  // Greetings
  'hello': { rh: { x: 440, y: 120, rot: -10, spread: true }, wave: true, smile: true },
  'goodbye': { rh: { x: 430, y: 140, rot: 5, spread: true }, wave: true, smile: true },
  'thank-you': { rh: { x: 350, y: 150, rot: -5, flat: true }, fromChin: true, smile: true },
  'please': { rh: { x: 310, y: 200, rot: 0, flat: true }, circle: true, smile: true },
  'sorry': { rh: { x: 310, y: 190, rot: 0, fist: true }, circle: true },
  'yes': { rh: { x: 400, y: 180, rot: 0, fist: true }, nod: true, smile: true },
  'no': { rh: { x: 400, y: 160, rot: 0, point2: true }, shake: true },
  
  // Basics
  'help': { rh: { x: 370, y: 250, rot: 0, thumbUp: true }, lh: { x: 260, y: 260, flat: true }, lift: true },
  'understand': { rh: { x: 380, y: 110, rot: 0, point: true }, flick: true },
  'know': { rh: { x: 370, y: 120, rot: 5, flat: true }, tap: true },
  'water': { rh: { x: 340, y: 150, rot: 0, w: true }, tap: true },
  'food': { rh: { x: 340, y: 160, rot: 0, pinch: true }, toMouth: true },
  'eat': { rh: { x: 330, y: 155, rot: -5, pinch: true }, toMouth: true },
  'drink': { rh: { x: 330, y: 150, rot: -15, cup: true }, toMouth: true },
  'sleep': { rh: { x: 340, y: 130, rot: 10, flat: true }, tilt: true, eyes: 'closed' },
  'come': { rh: { x: 420, y: 200, rot: 0, beckoning: true }, pull: true },
  'go': { rh: { x: 420, y: 200, rot: 0, point: true }, push: true },
  'stop': { rh: { x: 420, y: 200, rot: 0, flat: true, vertical: true } },
  'name': { rh: { x: 380, y: 180, rot: 0, point2: true }, lh: { x: 280, y: 180, point2: true }, tap: true },
  
  // Questions
  'what': { rh: { x: 400, y: 200, rot: 0, spread: true }, shake: true, brows: 'up' },
  'where': { rh: { x: 410, y: 190, rot: 0, point: true }, shake: true, brows: 'up' },
  'when': { rh: { x: 390, y: 170, rot: 0, point: true }, circle: true, brows: 'up' },
  'who': { rh: { x: 340, y: 150, rot: 0, point: true }, circle: true, brows: 'up' },
  'why': { rh: { x: 370, y: 130, rot: 0, point: true }, fromForehead: true, brows: 'up' },
  'how': { rh: { x: 380, y: 220, rot: 0, fist: true }, lh: { x: 280, y: 220, fist: true }, roll: true, brows: 'up' },
  
  // Family
  'mother': { rh: { x: 340, y: 140, rot: 0, spread: true }, atChin: true, smile: true },
  'father': { rh: { x: 340, y: 110, rot: 0, spread: true }, atForehead: true },
  'sister': { rh: { x: 340, y: 145, rot: 0, point: true }, atChin: true, down: true },
  'brother': { rh: { x: 340, y: 110, rot: 0, point: true }, atForehead: true, down: true },
  'family': { rh: { x: 400, y: 200, rot: 0, spread: true }, lh: { x: 240, y: 200, spread: true }, circle: true },
  'friend': { rh: { x: 380, y: 220, rot: 0, hook: true }, lh: { x: 280, y: 220, hook: true } },
  'child': { rh: { x: 400, y: 260, rot: 0, flat: true }, low: true },
  
  // Places
  'home': { rh: { x: 340, y: 140, rot: 0, pinch: true }, atChin: true, up: true },
  'school': { rh: { x: 400, y: 220, rot: 0, flat: true }, lh: { x: 260, y: 220, flat: true }, clap: true },
  'work': { rh: { x: 400, y: 230, rot: 0, fist: true }, lh: { x: 280, y: 240, fist: true }, tap: true },
  'hospital': { rh: { x: 300, y: 180, rot: 0, cross: true }, lh: { x: 280, y: 200, flat: true } },
  
  // Objects
  'book': { rh: { x: 380, y: 230, rot: 0, flat: true }, lh: { x: 280, y: 230, flat: true }, open: true },
  'money': { rh: { x: 370, y: 230, rot: 0, pinch: true }, lh: { x: 280, y: 240, flat: true }, tap: true },
  'bus': { rh: { x: 400, y: 200, rot: 0, grip: true }, drive: true },
  'train': { rh: { x: 400, y: 230, rot: 0, point2: true }, lh: { x: 280, y: 230, point2: true }, slide: true },
  
  // Time
  'time': { rh: { x: 380, y: 180, rot: 0, point: true }, lh: { x: 290, y: 190, fist: true }, tap: true },
  'today': { rh: { x: 380, y: 230, rot: 0, flat: true }, lh: { x: 280, y: 230, flat: true }, down: true },
  
  // Adjectives
  'good': { rh: { x: 340, y: 160, rot: 0, flat: true }, fromChin: true, down: true, smile: true },
  'bad': { rh: { x: 340, y: 160, rot: 0, flat: true }, fromChin: true, twist: true },
  'big': { rh: { x: 430, y: 200, rot: 0, flat: true }, lh: { x: 210, y: 200, flat: true }, apart: true },
  'small': { rh: { x: 370, y: 220, rot: 0, flat: true }, lh: { x: 280, y: 220, flat: true }, together: true },
  'happy': { rh: { x: 350, y: 200, rot: 0, flat: true }, upChest: true, smile: true },
  'sad': { rh: { x: 340, y: 150, rot: 0, spread: true }, downFace: true, eyes: 'sad' },
  'sick': { rh: { x: 340, y: 120, rot: 0, claw: true }, lh: { x: 300, y: 220, claw: true } },
  
  // People/Roles
  'doctor': { rh: { x: 370, y: 190, rot: 0, point2: true }, lh: { x: 280, y: 200, fist: true }, pulse: true },
  
  // Misc
  'india': { rh: { x: 340, y: 120, rot: 0, point: true }, atForehead: true, dot: true },
  'sign-language': { rh: { x: 400, y: 200, rot: 10, spread: true }, lh: { x: 250, y: 200, spread: true }, alternate: true },
  'learn': { rh: { x: 350, y: 170, rot: 0, claw: true }, lh: { x: 280, y: 230, flat: true }, pick: true },
  'teach': { rh: { x: 380, y: 170, rot: 0, flat: true }, lh: { x: 260, y: 170, flat: true }, push: true },
  'read': { rh: { x: 380, y: 200, rot: 0, point2: true }, lh: { x: 280, y: 220, flat: true }, scan: true },
  'write': { rh: { x: 380, y: 220, rot: -10, pinch: true }, lh: { x: 280, y: 230, flat: true }, write: true },
  'open': { rh: { x: 400, y: 210, rot: 0, flat: true }, lh: { x: 260, y: 210, flat: true }, open: true },
  'close': { rh: { x: 370, y: 210, rot: 0, flat: true }, lh: { x: 290, y: 210, flat: true }, close: true },
  
  // Pronouns
  'i': { rh: { x: 320, y: 210, rot: 0, point: true }, atSelf: true },
  'you': { rh: { x: 420, y: 210, rot: 0, point: true }, forward: true },
  'he-she': { rh: { x: 440, y: 200, rot: 0, point: true }, side: true },
  
  // Idle (default)
  'idle': { rh: { x: 380, y: 280, rot: 0, relaxed: true }, lh: { x: 260, y: 280, relaxed: true } },
};

function generateFingers(x, y, rot, pose) {
  const fingers = [];
  
  if (pose.fist) {
    // Closed fist
    fingers.push(`<ellipse class="skin" cx="${x}" cy="${y}" rx="20" ry="16" transform="rotate(${rot} ${x} ${y})" />`);
    fingers.push(`<ellipse class="outline-thin" cx="${x}" cy="${y}" rx="20" ry="16" transform="rotate(${rot} ${x} ${y})" />`);
  } else if (pose.flat) {
    // Flat palm — fingers together, extended
    fingers.push(`<ellipse class="skin" cx="${x}" cy="${y}" rx="22" ry="15" transform="rotate(${rot} ${x} ${y})" />`);
    for (let f = -2; f <= 2; f++) {
      if (f === -2) {
        // Thumb angled out
        fingers.push(`<rect class="finger" x="${x - 28}" y="${y - 4}" width="14" height="7" rx="3.5" transform="rotate(${rot - 30} ${x} ${y})" />`);
      } else {
        const fx = x + f * 8 - 10;
        fingers.push(`<rect class="finger" x="${fx}" y="${y - 42}" width="7" height="${26 - Math.abs(f) * 2}" rx="3.5" transform="rotate(${rot} ${x} ${y})" />`);
      }
    }
  } else if (pose.point) {
    // Pointing — index extended, others curled
    fingers.push(`<ellipse class="skin" cx="${x}" cy="${y}" rx="20" ry="15" transform="rotate(${rot} ${x} ${y})" />`);
    fingers.push(`<rect class="finger" x="${x - 3}" y="${y - 48}" width="7" height="32" rx="3.5" transform="rotate(${rot} ${x} ${y})" />`);
    // Curled fingers hint
    fingers.push(`<ellipse class="skin-dark" cx="${x - 8}" cy="${y - 8}" rx="8" ry="6" transform="rotate(${rot} ${x} ${y})" />`);
  } else if (pose.point2) {
    // Two fingers extended (V/peace)
    fingers.push(`<ellipse class="skin" cx="${x}" cy="${y}" rx="20" ry="15" transform="rotate(${rot} ${x} ${y})" />`);
    fingers.push(`<rect class="finger" x="${x - 7}" y="${y - 46}" width="7" height="30" rx="3.5" transform="rotate(${rot - 8} ${x} ${y})" />`);
    fingers.push(`<rect class="finger" x="${x + 1}" y="${y - 46}" width="7" height="30" rx="3.5" transform="rotate(${rot + 8} ${x} ${y})" />`);
  } else if (pose.spread) {
    // All fingers spread
    fingers.push(`<ellipse class="skin" cx="${x}" cy="${y}" rx="22" ry="16" transform="rotate(${rot} ${x} ${y})" />`);
    for (let f = -2; f <= 2; f++) {
      if (f === -2) {
        fingers.push(`<rect class="finger" x="${x - 30}" y="${y - 8}" width="14" height="7" rx="3.5" transform="rotate(${rot - 40} ${x} ${y})" />`);
      } else {
        const angle = rot + (f - 0.5) * 12;
        fingers.push(`<rect class="finger" x="${x + f * 9 - 10}" y="${y - 44}" width="7" height="26" rx="3.5" transform="rotate(${angle} ${x} ${y})" />`);
      }
    }
  } else if (pose.pinch) {
    // Thumb and index touching
    fingers.push(`<ellipse class="skin" cx="${x}" cy="${y}" rx="18" ry="14" transform="rotate(${rot} ${x} ${y})" />`);
    fingers.push(`<rect class="finger" x="${x - 3}" y="${y - 38}" width="7" height="24" rx="3.5" transform="rotate(${rot + 10} ${x} ${y})" />`);
    fingers.push(`<rect class="finger" x="${x - 16}" y="${y - 28}" width="7" height="18" rx="3.5" transform="rotate(${rot - 20} ${x} ${y})" />`);
  } else if (pose.thumbUp) {
    fingers.push(`<ellipse class="skin" cx="${x}" cy="${y}" rx="18" ry="14" transform="rotate(${rot} ${x} ${y})" />`);
    fingers.push(`<rect class="finger" x="${x - 3}" y="${y - 44}" width="8" height="30" rx="4" transform="rotate(${rot} ${x} ${y})" />`);
  } else if (pose.cup) {
    // Cupped hand (for drinking)
    fingers.push(`<ellipse class="skin" cx="${x}" cy="${y}" rx="20" ry="16" transform="rotate(${rot} ${x} ${y})" />`);
    fingers.push(`<path class="finger" d="M${x - 12} ${y - 30} Q${x} ${y - 40} ${x + 12} ${y - 30}" />`);
  } else if (pose.w) {
    // W shape (3 fingers)
    fingers.push(`<ellipse class="skin" cx="${x}" cy="${y}" rx="20" ry="14" transform="rotate(${rot} ${x} ${y})" />`);
    for (let f = -1; f <= 1; f++) {
      fingers.push(`<rect class="finger" x="${x + f * 9 - 3}" y="${y - 44}" width="7" height="28" rx="3.5" transform="rotate(${rot + f * 10} ${x} ${y})" />`);
    }
  } else if (pose.hook) {
    fingers.push(`<ellipse class="skin" cx="${x}" cy="${y}" rx="18" ry="14" transform="rotate(${rot} ${x} ${y})" />`);
    fingers.push(`<path class="finger" d="M${x} ${y - 20} Q${x + 10} ${y - 35} ${x + 5} ${y - 25}" />`);
  } else if (pose.claw) {
    fingers.push(`<ellipse class="skin" cx="${x}" cy="${y}" rx="20" ry="14" transform="rotate(${rot} ${x} ${y})" />`);
    for (let f = -1; f <= 1; f++) {
      fingers.push(`<path class="finger" d="M${x + f * 10} ${y - 20} Q${x + f * 15} ${y - 38} ${x + f * 8} ${y - 28}" />`);
    }
  } else if (pose.cross) {
    // Cross shape (medical)
    fingers.push(`<rect class="finger" x="${x - 3}" y="${y - 20}" width="7" height="24" rx="3" />`);
    fingers.push(`<rect class="finger" x="${x - 12}" y="${y - 11}" width="24" height="7" rx="3" />`);
  } else if (pose.grip) {
    fingers.push(`<ellipse class="skin" cx="${x}" cy="${y}" rx="16" ry="20" transform="rotate(${rot} ${x} ${y})" />`);
    fingers.push(`<ellipse class="outline-thin" cx="${x}" cy="${y}" rx="16" ry="20" transform="rotate(${rot} ${x} ${y})" />`);
  } else if (pose.beckoning) {
    fingers.push(`<ellipse class="skin" cx="${x}" cy="${y}" rx="18" ry="14" />`);
    fingers.push(`<path class="finger" d="M${x} ${y - 20} Q${x + 5} ${y - 32} ${x + 2} ${y - 22}" />`);
  } else {
    // Relaxed / default
    fingers.push(`<ellipse class="skin" cx="${x}" cy="${y}" rx="20" ry="15" transform="rotate(${rot} ${x} ${y})" />`);
    for (let f = -1; f <= 1; f++) {
      fingers.push(`<rect class="finger" x="${x + f * 9 - 3}" y="${y - 34}" width="7" height="20" rx="3.5" transform="rotate(${rot + f * 5} ${x} ${y})" />`);
    }
    fingers.push(`<rect class="finger" x="${x - 24}" y="${y - 4}" width="12" height="7" rx="3.5" transform="rotate(${rot - 20} ${x} ${y})" />`);
  }

  return fingers.join('\n    ');
}

function generateAnimation(pose, signName) {
  const anims = [];

  if (pose.wave) {
    anims.push(`<animateTransform attributeName="transform" type="rotate" values="-18 0 0;22 0 0;-18 0 0" dur="1.2s" repeatCount="indefinite" />`);
  } else if (pose.nod) {
    anims.push(`<animateTransform attributeName="transform" type="translate" values="0 0;0 -6;0 0" dur="0.8s" repeatCount="indefinite" />`);
  } else if (pose.shake) {
    anims.push(`<animateTransform attributeName="transform" type="translate" values="-8 0;8 0;-8 0" dur="0.7s" repeatCount="indefinite" />`);
  } else if (pose.circle) {
    anims.push(`<animateTransform attributeName="transform" type="translate" values="0 0;6 -6;0 -10;-6 -6;0 0" dur="1.5s" repeatCount="indefinite" />`);
  } else if (pose.tap) {
    anims.push(`<animateTransform attributeName="transform" type="translate" values="0 0;0 6;0 0" dur="0.6s" repeatCount="indefinite" />`);
  } else if (pose.lift) {
    anims.push(`<animateTransform attributeName="transform" type="translate" values="0 0;0 -16;0 0" dur="1.2s" repeatCount="indefinite" />`);
  } else if (pose.pull) {
    anims.push(`<animateTransform attributeName="transform" type="translate" values="10 0;-10 0;10 0" dur="1.0s" repeatCount="indefinite" />`);
  } else if (pose.push) {
    anims.push(`<animateTransform attributeName="transform" type="translate" values="-10 0;10 0;-10 0" dur="1.0s" repeatCount="indefinite" />`);
  } else if (pose.flick) {
    anims.push(`<animateTransform attributeName="transform" type="rotate" values="0 0 0;15 0 0;0 0 0" dur="0.5s" repeatCount="indefinite" />`);
  } else if (pose.toMouth) {
    anims.push(`<animateTransform attributeName="transform" type="translate" values="0 0;-10 -14;0 0" dur="1.0s" repeatCount="indefinite" />`);
  } else if (pose.clap) {
    anims.push(`<animateTransform attributeName="transform" type="translate" values="8 0;-2 0;8 0" dur="0.5s" repeatCount="indefinite" />`);
  } else if (pose.roll) {
    anims.push(`<animateTransform attributeName="transform" type="rotate" values="0 0 0;360 0 0" dur="2s" repeatCount="indefinite" />`);
  } else if (pose.alternate) {
    anims.push(`<animateTransform attributeName="transform" type="translate" values="0 -5;0 5;0 -5" dur="0.8s" repeatCount="indefinite" />`);
  } else if (pose.drive) {
    anims.push(`<animateTransform attributeName="transform" type="rotate" values="-10 0 0;10 0 0;-10 0 0" dur="1.0s" repeatCount="indefinite" />`);
  } else if (pose.slide) {
    anims.push(`<animateTransform attributeName="transform" type="translate" values="0 0;15 0;0 0" dur="1.2s" repeatCount="indefinite" />`);
  } else if (pose.write) {
    anims.push(`<animateTransform attributeName="transform" type="translate" values="0 0;8 3;0 6;-8 3;0 0" dur="1.5s" repeatCount="indefinite" />`);
  } else if (pose.scan) {
    anims.push(`<animateTransform attributeName="transform" type="translate" values="0 0;0 8;0 0" dur="1.0s" repeatCount="indefinite" />`);
  } else if (pose.apart) {
    anims.push(`<animateTransform attributeName="transform" type="translate" values="0 0;12 0;0 0" dur="1.0s" repeatCount="indefinite" />`);
  } else if (pose.together) {
    anims.push(`<animateTransform attributeName="transform" type="translate" values="0 0;-8 0;0 0" dur="1.0s" repeatCount="indefinite" />`);
  } else if (pose.upChest) {
    anims.push(`<animateTransform attributeName="transform" type="translate" values="0 0;0 -12;0 0" dur="1.0s" repeatCount="indefinite" />`);
  } else if (pose.downFace) {
    anims.push(`<animateTransform attributeName="transform" type="translate" values="0 0;0 12;0 0" dur="1.2s" repeatCount="indefinite" />`);
  } else if (pose.pulse) {
    anims.push(`<animateTransform attributeName="transform" type="translate" values="0 0;4 0;0 0;4 0;0 0" dur="1.5s" repeatCount="indefinite" />`);
  } else if (pose.pick) {
    anims.push(`<animateTransform attributeName="transform" type="translate" values="0 0;0 -20;0 0" dur="1.2s" repeatCount="indefinite" />`);
  } else if (pose.open) {
    anims.push(`<animateTransform attributeName="transform" type="rotate" values="0 0 0;25 0 0;0 0 0" dur="1.5s" repeatCount="indefinite" />`);
  } else if (pose.close) {
    anims.push(`<animateTransform attributeName="transform" type="rotate" values="0 0 0;-25 0 0;0 0 0" dur="1.5s" repeatCount="indefinite" />`);
  }

  return anims.join('\n      ');
}

function generateSVG(signName, pose) {
  const rh = pose.rh || { x: 400, y: 240, rot: 0 };
  const lh = pose.lh || null;
  const smile = pose.smile;
  const eyesClosed = pose.eyes === 'closed';
  const eyesSad = pose.eyes === 'sad';
  const brows = pose.brows;

  const mouthPath = smile
    ? 'M296 154 Q320 172 344 154'
    : eyesSad
      ? 'M296 160 Q320 148 344 160'
      : 'M302 156 L338 156';

  const eyeRY = eyesClosed ? 1 : 7;
  const browOffset = brows === 'up' ? -6 : 0;

  // Dark, sharp avatar color palette
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 640 480" role="img" aria-labelledby="title desc">
  <title id="title">ISL sign: ${signName}</title>
  <desc id="desc">SilentBridge avatar performing the Indian Sign Language sign for "${signName}".</desc>
  <defs>
    <style>
      .bg { fill: #1a1e2e; }
      .torso { fill: #2a3a5c; }
      .shirt { fill: #3d5a8a; }
      .skin { fill: #d4a574; }
      .skin-dark { fill: #c49464; }
      .outline { fill: none; stroke: #1a2030; stroke-width: 5; stroke-linecap: round; stroke-linejoin: round; }
      .outline-thin { fill: none; stroke: #1a2030; stroke-width: 3; stroke-linecap: round; stroke-linejoin: round; }
      .finger { fill: #d8ad7c; stroke: #1a2030; stroke-width: 2.5; }
      .eye { fill: #e8e8ff; }
      .pupil { fill: #1a2030; }
      .mouth { fill: none; stroke: #8b5e5e; stroke-width: 3.5; stroke-linecap: round; }
      .hair { fill: #1a1a2e; }
      .glow { fill: none; stroke: #4a6fa5; stroke-width: 1; opacity: 0.3; }
      .label-bg { fill: rgba(0,0,0,0.6); }
      .label-text { fill: #e8e8ff; font-family: 'Inter', system-ui, sans-serif; font-size: 14px; font-weight: 600; letter-spacing: 0.05em; }
    </style>
  </defs>

  <!-- Background -->
  <rect class="bg" width="640" height="480" rx="0" />
  <ellipse cx="320" cy="460" rx="120" ry="12" fill="#141828" opacity="0.6" />

  <!-- Body -->
  <g>
    <rect class="shirt" x="240" y="178" width="160" height="240" rx="78" />
    <rect class="torso" x="290" y="170" width="60" height="36" rx="18" />
    
    <!-- Head -->
    <circle class="skin" cx="320" cy="125" r="58" />
    <ellipse class="hair" cx="320" cy="85" rx="60" ry="28" />
    <path class="hair" d="M262 105 Q260 70 290 60 Q320 52 350 60 Q380 70 378 105" />
    
    <!-- Eyes -->
    <g transform="translate(0 ${browOffset})">
      <ellipse class="eye" cx="298" cy="120" rx="8" ry="${eyeRY}" />
      <ellipse class="eye" cx="342" cy="120" rx="8" ry="${eyeRY}" />${eyeRY > 1 ? `
      <ellipse class="pupil" cx="299" cy="121" rx="4" ry="4.5">
        <animate attributeName="ry" values="4.5;4.5;0.5;4.5;4.5" dur="4s" repeatCount="indefinite" />
      </ellipse>
      <ellipse class="pupil" cx="341" cy="121" rx="4" ry="4.5">
        <animate attributeName="ry" values="4.5;4.5;0.5;4.5;4.5" dur="4s" repeatCount="indefinite" />
      </ellipse>` : ''}
    </g>
    
    <!-- Mouth -->
    <path class="mouth" d="${mouthPath}" />
  </g>

  <!-- Left arm + hand -->
  <g transform="translate(260 248)">
    <path class="outline" d="M0 0 Q-20 0 ${lh ? `${lh.x - 260} ${lh.y - 248}` : '-50 30'}" />
    ${lh 
      ? `<g transform="translate(${lh.x - 260} ${lh.y - 248})">
      ${generateFingers(0, 0, lh.rot || 0, lh)}
    </g>`
      : `<g transform="translate(-62 38)">
      <ellipse class="skin" cx="0" cy="0" rx="18" ry="14" />
      <rect class="finger" x="-8" y="-30" width="6" height="18" rx="3" />
      <rect class="finger" x="-1" y="-32" width="6" height="20" rx="3" />
      <rect class="finger" x="6" y="-30" width="6" height="18" rx="3" />
    </g>`}
  </g>

  <!-- Right arm + hand (signing hand) -->
  <g transform="translate(380 240)">
    <g>
      ${generateAnimation(pose, signName)}
      <path class="outline" d="M0 0 Q20 -10 ${rh.x - 380} ${rh.y - 240}" />
      <g transform="translate(${rh.x - 380} ${rh.y - 240})">
        ${generateFingers(0, 0, rh.rot, rh)}
      </g>
    </g>
  </g>

  <!-- Sign label overlay -->
  <rect class="label-bg" x="0" y="440" width="640" height="40" rx="0" />
  <text class="label-text" x="320" y="465" text-anchor="middle">${signName.toUpperCase().replace(/-/g, ' ')}</text>

  <!-- Subtle glow accent -->
  <circle class="glow" cx="320" cy="240" r="200">
    <animate attributeName="r" values="195;205;195" dur="3s" repeatCount="indefinite" />
  </circle>
</svg>`;

  return svg;
}

// Generate all SVGs
console.log('Generating ISL sign SVGs...');
let count = 0;

for (const [name, pose] of Object.entries(SIGN_POSES)) {
  const svg = generateSVG(name, pose);
  const filename = `${name}.svg`;
  writeFileSync(join(OUTPUT_DIR, filename), svg);
  count++;
  console.log(`  ✓ ${filename}`);
}

console.log(`\nGenerated ${count} sign SVGs in ${OUTPUT_DIR}`);
