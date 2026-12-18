import * as THREE from 'three';

export function createStageBackdropTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 1024;
  canvas.height = 512;
  const ctx = canvas.getContext('2d')!;

  // Rich crimson gradient inspired by the Bhajan Repost poster
  const bg = ctx.createRadialGradient(512, 230, 40, 512, 256, 620);
  bg.addColorStop(0, '#B91418');
  bg.addColorStop(0.55, '#820A0D');
  bg.addColorStop(1, '#3D0406');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, 1024, 512);

  // Subtle ornamental mandala rings
  ctx.save();
  ctx.translate(512, 210);
  ctx.strokeStyle = 'rgba(245, 232, 208, 0.14)';
  ctx.lineWidth = 2;
  for (let r = 130; r <= 310; r += 36) {
    ctx.beginPath();
    ctx.arc(0, 0, r, 0, Math.PI * 2);
    ctx.stroke();
  }
  ctx.restore();

  // Parchment glowing sun disc behind the temple silhouette
  const discGrad = ctx.createRadialGradient(512, 180, 10, 512, 180, 130);
  discGrad.addColorStop(0, '#FFF5DF');
  discGrad.addColorStop(0.85, '#F5E0BA');
  discGrad.addColorStop(1, 'rgba(245, 224, 186, 0.9)');
  ctx.fillStyle = discGrad;
  ctx.beginPath();
  ctx.arc(512, 185, 112, 0, Math.PI * 2);
  ctx.fill();

  // Temple Shikhara silhouette
  ctx.fillStyle = '#180B0C';
  ctx.beginPath();
  ctx.moveTo(410, 275);
  ctx.lineTo(432, 230);
  ctx.lineTo(448, 230);
  ctx.lineTo(458, 185);
  ctx.lineTo(476, 185);
  ctx.lineTo(492, 118);
  ctx.lineTo(512, 72);
  ctx.lineTo(532, 118);
  ctx.lineTo(548, 185);
  ctx.lineTo(566, 185);
  ctx.lineTo(576, 230);
  ctx.lineTo(592, 230);
  ctx.lineTo(614, 275);
  ctx.closePath();
  ctx.fill();

  // Saffron fluttering temple flag
  ctx.fillStyle = '#F59E0B';
  ctx.fillRect(510, 38, 4, 38);
  ctx.beginPath();
  ctx.moveTo(514, 40);
  ctx.quadraticCurveTo(548, 32, 578, 46);
  ctx.quadraticCurveTo(548, 56, 514, 58);
  ctx.closePath();
  ctx.fill();

  // Royal Cobalt Blue brush stroke behind "Repost"
  ctx.save();
  ctx.translate(512, 345);
  ctx.rotate(-0.03);
  ctx.fillStyle = '#0B2C8A';
  ctx.beginPath();
  ctx.roundRect(-215, -42, 430, 84, 16);
  ctx.fill();
  ctx.restore();

  // "Bhajan" cream serif typography
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = '#1A0708';
  ctx.font = 'bold 92px Georgia, serif';
  ctx.fillText('Bhajan', 515, 255);
  ctx.fillStyle = '#F5E8D0';
  ctx.fillText('Bhajan', 512, 251);

  // "Repost" saffron gold bold typography
  ctx.fillStyle = '#061442';
  ctx.font = 'italic 800 72px sans-serif';
  ctx.fillText('Repost', 515, 348);
  ctx.fillStyle = '#FFC107';
  ctx.fillText('Repost', 512, 344);

  // Bottom event strip
  ctx.fillStyle = '#F5E8D0';
  ctx.font = '600 18px sans-serif';
  ctx.fillText('A DEVOTIONAL MUSIC CONCERT  ·  15 MAY 2026  ·  ORACLE LIFESTYLE EPOMA, AAU', 512, 442);

  // Gold hairline border
  ctx.strokeStyle = 'rgba(251, 191, 36, 0.55)';
  ctx.lineWidth = 6;
  ctx.strokeRect(14, 14, 996, 484);

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = maxAnisotropy;
  return texture;
}

export function createRampSurfaceTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#1C1415';
  ctx.fillRect(0, 0, 512, 512);

  // Subtle woven carpet texture
  ctx.fillStyle = 'rgba(130, 12, 16, 0.28)';
  ctx.fillRect(28, 0, 456, 512);

  // Gold runner border lines
  ctx.strokeStyle = '#F59E0B';
  ctx.lineWidth = 6;
  ctx.strokeRect(32, 8, 448, 496);

  // Center lotus / mandala emblem
  ctx.save();
  ctx.translate(256, 256);
  ctx.strokeStyle = 'rgba(251, 191, 36, 0.45)';
  ctx.lineWidth = 3;
  for (let i = 0; i < 12; i++) {
    ctx.rotate((Math.PI * 2) / 12);
    ctx.beginPath();
    ctx.ellipse(0, -68, 18, 46, 0, 0, Math.PI * 2);
    ctx.stroke();
  }
  ctx.beginPath();
  ctx.arc(0, 0, 32, 0, Math.PI * 2);
  ctx.stroke();
  ctx.restore();

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = maxAnisotropy;
  return texture;
}

export function createFloorGridTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#140C0D';
  ctx.fillRect(0, 0, 512, 512);

  // Subtle courtyard tile lines
  ctx.strokeStyle = 'rgba(245, 232, 208, 0.045)';
  ctx.lineWidth = 1;
  const step = 64;
  for (let i = 0; i <= 512; i += step) {
    ctx.beginPath();
    ctx.moveTo(i, 0);
    ctx.lineTo(i, 512);
    ctx.stroke();

    ctx.beginPath();
    ctx.moveTo(0, i);
    ctx.lineTo(512, i);
    ctx.stroke();
  }

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.wrapS = THREE.RepeatWrapping;
  texture.wrapT = THREE.RepeatWrapping;
  texture.repeat.set(16, 16);
  texture.anisotropy = maxAnisotropy;
  return texture;
}

export function createSectionLabelTexture(
  title: string,
  subtitle: string | undefined,
  maxAnisotropy: number,
  lightText = false,
): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 160;
  const ctx = canvas.getContext('2d')!;

  ctx.clearRect(0, 0, 512, 160);

  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';

  ctx.fillStyle = lightText ? 'rgba(255, 248, 236, 0.92)' : 'rgba(20, 12, 13, 0.85)';
  ctx.font = '800 42px sans-serif';
  ctx.fillText(title.toUpperCase(), 256, subtitle ? 64 : 80);

  if (subtitle) {
    ctx.fillStyle = lightText ? 'rgba(251, 191, 36, 0.95)' : 'rgba(15, 23, 42, 0.72)';
    ctx.font = '700 22px sans-serif';
    ctx.fillText(subtitle.toUpperCase(), 256, 114);
  }

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = maxAnisotropy;
  return texture;
}

export function createContactShadowTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 128;
  canvas.height = 128;
  const ctx = canvas.getContext('2d')!;
  const grad = ctx.createRadialGradient(64, 64, 4, 64, 64, 62);
  grad.addColorStop(0, 'rgba(0, 0, 0, 0.65)');
  grad.addColorStop(0.6, 'rgba(0, 0, 0, 0.25)');
  grad.addColorStop(1, 'rgba(0, 0, 0, 0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 128, 128);
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  return texture;
}
