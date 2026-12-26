import * as THREE from 'three';

export const TILE = 64;
/** The event's own pattern strip: triangle, four dots, ring, two half circles. */
export function drawPattern(c: CanvasRenderingContext2D, x: number, y: number, s: number, i: number, bg = '#0a1147') {
  c.save();
  c.translate(x, y);
  c.scale(s / 100, s / 100);
  const k = ((i % 4) + 4) % 4;
  const circ = (cx: number, cy: number, r: number) => { c.beginPath(); c.arc(cx, cy, r, 0, 7); c.fill(); };
  if (k === 0) {
    c.fillStyle = '#ff863f'; c.fillRect(0, 0, 100, 100);
    c.fillStyle = bg; c.beginPath(); c.moveTo(0, 0); c.lineTo(100, 40); c.lineTo(28, 100); c.fill();
  } else if (k === 1) {
    c.fillStyle = '#23c8e4'; for (const a of [25, 75]) for (const b of [25, 75]) circ(a, b, 25);
  } else if (k === 2) {
    c.fillStyle = '#8c51ad'; c.fillRect(0, 0, 100, 100); c.fillStyle = '#2b0f45'; circ(50, 50, 36); c.fillStyle = '#fef8ec'; circ(50, 50, 13);
  } else {
    c.fillStyle = '#ffce39'; for (const a of [50, 100]) { c.beginPath(); c.arc(a, 50, 50, Math.PI / 2, -Math.PI / 2); c.fill(); }
  }
  c.restore();
}

export function createLed() {
  const mk = (w: number, h: number) => {
    const c = document.createElement('canvas'); c.width = w; c.height = h;
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
    return { c, x: c.getContext('2d')!, t };
  };
  const main = mk(1024, 512), tall = mk(192, 384), tile = mk(256, 256);
  const logo = new Image();
  logo.src = `${import.meta.env.BASE_URL}brand/logo.svg`;
  const bars = new Float32Array(56);
  const draw = (t: number, level: number, beat: number) => {
    const { x } = main;
    const g = x.createLinearGradient(0, 0, 1024, 512);
    g.addColorStop(0, '#3b1a78'); g.addColorStop(0.45, '#8c51ad'); g.addColorStop(0.8, '#e8703a'); g.addColorStop(1, '#ffae3b');
    x.fillStyle = g; x.fillRect(0, 0, 1024, 512);
    // lotus made of thin petals, like the logo reveal
    x.save(); x.translate(512, 235); x.rotate(t * 0.06); x.strokeStyle = 'rgba(255,240,214,.3)'; x.lineWidth = 2;
    for (let p = 0; p < 12; p++) {
      x.rotate(Math.PI / 6);
      for (let k = 1; k < 5; k++) { x.beginPath(); x.moveTo(0, 40); x.quadraticCurveTo(k * 26 + beat * 8, 170, 0, 330 + beat * 12); x.quadraticCurveTo(-k * 26 - beat * 8, 170, 0, 40); x.stroke(); }
    }
    x.restore();
    for (let i = 0; i < bars.length; i++) {
      const target = (0.18 + level) * (0.35 + 0.65 * Math.abs(Math.sin(t * (1.6 + (i % 5) * 0.5) + i * 0.8)));
      bars[i] += (target - bars[i]) * 0.3;
      x.fillStyle = 'rgba(255,240,214,.34)'; x.fillRect(i * 18.3 + 3, 512 - bars[i] * 110, 11, bars[i] * 110);
    }
    if (logo.complete && logo.naturalWidth) {
      const w = 640 * (1 + beat * 0.025), h = w * (1120 / 2068);
      x.shadowColor = 'rgba(28,12,49,.75)'; x.shadowBlur = 26; x.drawImage(logo, 512 - w / 2, 238 - h / 2, w, h); x.shadowBlur = 0;
    }
    main.t.needsUpdate = true;
    const o = (t * 18) % 256;
    tall.x.fillStyle = '#150b33'; tall.x.fillRect(0, 0, 192, 384);
    for (let r = -1; r < 7; r++) for (let q = 0; q < 3; q++) drawPattern(tall.x, q * 64, r * 64 + (o % 64), 64, r - Math.floor(o / 64) + q * 3 + 400, '#150b33');
    tall.t.needsUpdate = true;
    const step = Math.floor(t * 0.8);
    tile.x.fillStyle = '#150b33'; tile.x.fillRect(0, 0, 256, 256);
    for (let i = 0; i < 4; i++) drawPattern(tile.x, (i % 2) * 128, (i >> 1) * 128, 128, i + step + (i >> 1), '#150b33');
    tile.t.needsUpdate = true;
  };
  return { main: main.t, tall: tall.t, tile: tile.t, draw };
}
