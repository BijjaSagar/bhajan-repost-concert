import * as THREE from 'three';

/* Small seeded RNG so textures look identical on every load */
export function mulberry32(seed: number) {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function makeCanvas(w: number, h: number) {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const ctx = c.getContext('2d')!;
  return { c, ctx };
}

function finish(c: HTMLCanvasElement, aniso: number, repeat?: [number, number], srgb = true) {
  const tex = new THREE.CanvasTexture(c);
  if (srgb) tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = aniso;
  if (repeat) {
    tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(repeat[0], repeat[1]);
  }
  tex.needsUpdate = true;
  return tex;
}

/** Fine grass blades detail (tiles many times) */
export function createGrassDetailTexture(aniso: number) {
  const size = 512;
  const { c, ctx } = makeCanvas(size, size);
  const rnd = mulberry32(7);
  ctx.fillStyle = '#63803f';
  ctx.fillRect(0, 0, size, size);
  for (let i = 0; i < 9000; i++) {
    const x = rnd() * size;
    const y = rnd() * size;
    const len = 4 + rnd() * 9;
    const lean = (rnd() - 0.5) * 4;
    const g = 120 + rnd() * 90;
    const r = 60 + rnd() * 50;
    ctx.strokeStyle = `rgba(${r},${g},${40 + rnd() * 30},${0.35 + rnd() * 0.5})`;
    ctx.lineWidth = 0.8 + rnd() * 1.1;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x + lean, y - len);
    ctx.stroke();
  }
  // tiny clover / flower specks
  for (let i = 0; i < 160; i++) {
    ctx.fillStyle = rnd() > 0.6 ? 'rgba(255,240,170,0.7)' : 'rgba(255,255,255,0.45)';
    ctx.beginPath();
    ctx.arc(rnd() * size, rnd() * size, 0.9 + rnd() * 1.1, 0, Math.PI * 2);
    ctx.fill();
  }
  return finish(c, aniso, [1, 1]);
}

/** Large-scale lawn colour: mowing stripes + soft patches (covers whole ground once) */
export function createLawnMacroTexture(aniso: number) {
  const size = 1024;
  const { c, ctx } = makeCanvas(size, size);
  const rnd = mulberry32(11);
  ctx.fillStyle = '#d9dccb';
  ctx.fillRect(0, 0, size, size);
  // mowing stripes
  const stripes = 46;
  for (let i = 0; i < stripes; i++) {
    ctx.fillStyle = i % 2 ? 'rgba(255,255,210,0.07)' : 'rgba(20,50,10,0.07)';
    ctx.fillRect((i * size) / stripes, 0, size / stripes + 1, size);
  }
  // soft patches
  for (let i = 0; i < 260; i++) {
    const x = rnd() * size;
    const y = rnd() * size;
    const r = 10 + rnd() * 60;
    const g = ctx.createRadialGradient(x, y, 0, x, y, r);
    const dark = rnd() > 0.5;
    g.addColorStop(0, dark ? 'rgba(40,70,20,0.16)' : 'rgba(190,200,110,0.12)');
    g.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = g;
    ctx.fillRect(x - r, y - r, r * 2, r * 2);
  }
  return finish(c, aniso);
}

export function createCarpetTexture(aniso: number) {
  const size = 256;
  const { c, ctx } = makeCanvas(size, size);
  const rnd = mulberry32(5);
  ctx.fillStyle = '#d9d2c6';
  ctx.fillRect(0, 0, size, size);
  for (let y = 0; y < size; y += 2) {
    for (let x = 0; x < size; x += 2) {
      const v = 200 + rnd() * 50;
      ctx.fillStyle = `rgb(${v},${v - 4},${v - 10})`;
      ctx.fillRect(x, y, 2, 2);
    }
  }
  return finish(c, aniso, [1, 1]);
}

export function createWoodTexture(aniso: number) {
  const w = 512;
  const h = 512;
  const { c, ctx } = makeCanvas(w, h);
  const rnd = mulberry32(21);
  const plankH = 32;
  for (let y = 0; y < h; y += plankH) {
    const base = 110 + rnd() * 40;
    ctx.fillStyle = `rgb(${base + 40},${base + 8},${base - 30})`;
    ctx.fillRect(0, y, w, plankH);
    for (let i = 0; i < 40; i++) {
      ctx.strokeStyle = `rgba(60,30,10,${0.05 + rnd() * 0.12})`;
      ctx.lineWidth = 1;
      ctx.beginPath();
      const yy = y + rnd() * plankH;
      ctx.moveTo(0, yy);
      ctx.bezierCurveTo(w * 0.3, yy + rnd() * 4 - 2, w * 0.6, yy + rnd() * 4 - 2, w, yy);
      ctx.stroke();
    }
    ctx.fillStyle = 'rgba(30,15,5,0.55)';
    ctx.fillRect(0, y, w, 1.5);
    const seam = rnd() * w;
    ctx.fillRect(seam, y, 1.5, plankH);
  }
  return finish(c, aniso, [1, 1]);
}

export function createPaverTexture(aniso: number) {
  const size = 256;
  const { c, ctx } = makeCanvas(size, size);
  const rnd = mulberry32(31);
  ctx.fillStyle = '#9b8f80';
  ctx.fillRect(0, 0, size, size);
  const s = 32;
  for (let y = 0; y < size; y += s) {
    for (let x = 0; x < size; x += s) {
      const off = (y / s) % 2 ? s / 2 : 0;
      const v = 200 + rnd() * 35;
      ctx.fillStyle = `rgb(${v},${v - 12},${v - 28})`;
      ctx.fillRect(((x + off) % size) + 1.5, y + 1.5, s - 3, s - 3);
    }
  }
  return finish(c, aniso, [1, 1]);
}

/** Soft radial glow sprite */
export function createGlowTexture() {
  const size = 128;
  const { c, ctx } = makeCanvas(size, size);
  const g = ctx.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2);
  g.addColorStop(0, 'rgba(255,255,255,1)');
  g.addColorStop(0.25, 'rgba(255,255,255,0.55)');
  g.addColorStop(0.6, 'rgba(255,255,255,0.12)');
  g.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, size, size);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/** Vertical gradient used as alpha for volumetric light beams (bright at source) */
export function createBeamTexture() {
  const { c, ctx } = makeCanvas(4, 256);
  // alphaMap reads the green channel, so draw an opaque grey ramp:
  // white at the top of the canvas (= the lamp end of the cone) fading to black.
  const g = ctx.createLinearGradient(0, 0, 0, 256);
  g.addColorStop(0, '#ffffff');
  g.addColorStop(0.4, '#5a5a5a');
  g.addColorStop(1, '#000000');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 4, 256);
  const tex = new THREE.CanvasTexture(c);
  return tex;
}

export function createLabelTexture(
  text: string,
  sub: string,
  color: string,
  aniso: number,
): THREE.CanvasTexture {
  const w = 1024;
  const h = 256;
  const { c, ctx } = makeCanvas(w, h);
  ctx.clearRect(0, 0, w, h);
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = '800 108px "Plus Jakarta Sans", system-ui, sans-serif';
  ctx.fillStyle = 'rgba(255,255,255,0.92)';
  ctx.shadowColor = color;
  ctx.shadowBlur = 24;
  ctx.fillText(text.toUpperCase(), w / 2, h / 2 - 22);
  ctx.shadowBlur = 0;
  ctx.font = '600 46px "Plus Jakarta Sans", system-ui, sans-serif';
  ctx.fillStyle = 'rgba(255,255,255,0.75)';
  ctx.fillText(sub, w / 2, h / 2 + 62);
  return finish(c, aniso);
}

/** Striped canopy fabric for food stalls */
export function createStripeTexture(a: string, b: string) {
  const { c, ctx } = makeCanvas(256, 16);
  const n = 8;
  for (let i = 0; i < n; i++) {
    ctx.fillStyle = i % 2 ? a : b;
    ctx.fillRect((i * 256) / n, 0, 256 / n, 16);
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  return tex;
}

/** Entrance arch / signage text */
export function createSignTexture(title: string, sub: string, aniso: number) {
  const w = 1024;
  const h = 256;
  const { c, ctx } = makeCanvas(w, h);
  const g = ctx.createLinearGradient(0, 0, w, 0);
  g.addColorStop(0, '#ff3e9a');
  g.addColorStop(0.5, '#ff9f1c');
  g.addColorStop(1, '#ffc93c');
  ctx.fillStyle = '#1a0d2e';
  ctx.fillRect(0, 0, w, h);
  ctx.strokeStyle = g;
  ctx.lineWidth = 10;
  ctx.strokeRect(8, 8, w - 16, h - 16);
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = 'italic 700 110px "Fraunces", Georgia, serif';
  ctx.fillStyle = g;
  ctx.fillText(title, w / 2, h / 2 - 18);
  ctx.font = '700 34px "Plus Jakarta Sans", system-ui, sans-serif';
  ctx.fillStyle = '#fff3d6';
  ctx.fillText(sub, w / 2, h / 2 + 72);
  return finish(c, aniso);
}
