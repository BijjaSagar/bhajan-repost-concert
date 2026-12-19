import QRCode from 'qrcode';
import { BookedPass, EVENT, SECTION_MAP, SeatData, SectionId } from '../data/venueData';

export const POSTER_URL = 'assets/aistudio/file_000000002c5482088c01a28eac7f2205_8c735fd2.png';

const W = 1600;
const H = 640;
const STUB = 380;

export function gateFor(id: SectionId): string {
  if (id.startsWith('lounge')) return 'VIP';
  if (id.startsWith('fan-pit') || id.startsWith('diamond')) return 'A';
  if (id === 'platinum') return 'B';
  if (id === 'gold') return 'C';
  return 'D';
}

let posterPromise: Promise<HTMLImageElement | null> | null = null;
function loadPoster() {
  if (!posterPromise) {
    posterPromise = new Promise((resolve) => {
      const img = new Image();
      img.onload = () => resolve(img);
      img.onerror = () => resolve(null);
      img.src = POSTER_URL;
    });
  }
  return posterPromise;
}

function roundRect(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

/** Draws one festival ticket for a single seat. Returns the canvas. */
export async function renderSeatTicket(pass: BookedPass, seat: SeatData, index: number): Promise<HTMLCanvasElement> {
  if (document.fonts?.ready) await document.fonts.ready;
  const poster = await loadPoster();
  const sec = SECTION_MAP[seat.sectionId];
  const c = document.createElement('canvas');
  c.width = W;
  c.height = H;
  const ctx = c.getContext('2d')!;

  // Ticket body shape with perforation notches
  ctx.save();
  roundRect(ctx, 0, 0, W, H, 36);
  ctx.clip();

  // Background gradient
  const bg = ctx.createLinearGradient(0, 0, W, H);
  bg.addColorStop(0, '#1b0b3a');
  bg.addColorStop(0.45, '#4a1170');
  bg.addColorStop(1, '#16092e');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, W, H);

  // colour glows
  const glow = (x: number, y: number, r: number, col: string) => {
    const g = ctx.createRadialGradient(x, y, 0, x, y, r);
    g.addColorStop(0, col);
    g.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = g;
    ctx.fillRect(x - r, y - r, r * 2, r * 2);
  };
  glow(820, 80, 420, 'rgba(255,62,154,0.45)');
  glow(1150, 620, 380, 'rgba(255,159,28,0.40)');
  glow(500, 640, 300, 'rgba(0,184,169,0.25)');

  // Poster art on the left
  const artW = 380;
  ctx.save();
  ctx.beginPath();
  ctx.rect(0, 0, artW, H);
  ctx.clip();
  if (poster) {
    const s = Math.max(artW / poster.width, H / poster.height);
    const pw = poster.width * s;
    const ph = poster.height * s;
    ctx.drawImage(poster, (artW - pw) / 2, (H - ph) / 2, pw, ph);
  } else {
    ctx.fillStyle = '#9b0e3a';
    ctx.fillRect(0, 0, artW, H);
  }
  ctx.restore();
  const fade = ctx.createLinearGradient(artW - 160, 0, artW, 0);
  fade.addColorStop(0, 'rgba(27,11,58,0)');
  fade.addColorStop(1, 'rgba(27,11,58,1)');
  ctx.fillStyle = fade;
  ctx.fillRect(artW - 160, 0, 161, H);

  // Mandala rings watermark
  ctx.save();
  ctx.translate(1060, 320);
  ctx.globalAlpha = 0.08;
  ctx.strokeStyle = '#ffd23f';
  for (let r = 60; r < 360; r += 36) {
    ctx.beginPath();
    for (let i = 0; i <= 64; i++) {
      const a = (i / 64) * Math.PI * 2;
      const rr = r + Math.sin(a * 12) * 6;
      const x = Math.cos(a) * rr;
      const y = Math.sin(a) * rr;
      if (i === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.lineWidth = 2;
    ctx.stroke();
  }
  ctx.restore();

  // Main text block
  const x0 = artW + 44;
  ctx.fillStyle = 'rgba(255,255,255,0.7)';
  ctx.font = '700 20px "Plus Jakarta Sans", sans-serif';
  ctx.textBaseline = 'alphabetic';
  ctx.fillText('B H A J A N   K I R T A N   C O N C E R T', x0, 76);

  ctx.font = 'italic 700 92px "Fraunces", Georgia, serif';
  const tg = ctx.createLinearGradient(x0, 0, x0 + 600, 0);
  tg.addColorStop(0, '#ffd23f');
  tg.addColorStop(0.5, '#ff9f1c');
  tg.addColorStop(1, '#ff3e9a');
  ctx.fillStyle = tg;
  ctx.fillText(EVENT.name, x0, 170);
  ctx.fillStyle = 'rgba(255,246,236,0.85)';
  ctx.font = '600 24px "Plus Jakarta Sans", sans-serif';
  ctx.fillText(EVENT.tagline, x0 + 4, 210);

  // Info pills
  const pill = (x: number, y: number, label: string, value: string, w: number) => {
    roundRect(ctx, x, y, w, 78, 18);
    ctx.fillStyle = 'rgba(255,255,255,0.08)';
    ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,0.18)';
    ctx.lineWidth = 1.5;
    ctx.stroke();
    ctx.fillStyle = 'rgba(255,255,255,0.6)';
    ctx.font = '700 15px "Plus Jakarta Sans", sans-serif';
    ctx.fillText(label.toUpperCase(), x + 18, y + 28);
    ctx.fillStyle = '#fff6ec';
    let size = 26;
    ctx.font = `700 ${size}px "Plus Jakarta Sans", sans-serif`;
    while (ctx.measureText(value).width > w - 36 && size > 15) {
      size -= 1;
      ctx.font = `700 ${size}px "Plus Jakarta Sans", sans-serif`;
    }
    ctx.fillText(value, x + 18, y + 62);
  };
  const venueW = W - STUB - 28 - (x0 + 205 * 2 + 24);
  pill(x0, 248, 'Date', EVENT.dateLabel, 205);
  pill(x0 + 217, 248, 'Time', EVENT.timeLabel, 205);
  pill(x0 + 434, 248, 'Venue', 'Oracle Lifestyle Epoma, AAU', venueW);

  // Seat block (big, coloured)
  const seatBoxY = 352;
  const boxes: Array<[string, string, number]> = [
    ['Section', sec.shortName, 250],
    ['Row', seat.rowLabel, 120],
    ['Seat', String(seat.colNumber), 120],
    ['Gate', gateFor(seat.sectionId), 140],
  ];
  let bx = x0;
  boxes.forEach(([label, value, w], i) => {
    roundRect(ctx, bx, seatBoxY, w, 112, 20);
    const g = ctx.createLinearGradient(bx, seatBoxY, bx + w, seatBoxY + 112);
    g.addColorStop(0, i === 0 ? sec.accentHex : 'rgba(255,255,255,0.12)');
    g.addColorStop(1, i === 0 ? sec.accent2Hex : 'rgba(255,255,255,0.04)');
    ctx.fillStyle = g;
    ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,0.22)';
    ctx.stroke();
    ctx.fillStyle = 'rgba(255,255,255,0.75)';
    ctx.font = '700 15px "Plus Jakarta Sans", sans-serif';
    ctx.fillText(label.toUpperCase(), bx + 18, seatBoxY + 32);
    ctx.fillStyle = '#ffffff';
    ctx.font = `800 ${value.length > 7 ? 34 : 50}px "Plus Jakarta Sans", sans-serif`;
    ctx.fillText(value, bx + 18, seatBoxY + 90);
    bx += w + 14;
  });

  // Holder + id
  ctx.fillStyle = 'rgba(255,255,255,0.6)';
  ctx.font = '700 15px "Plus Jakarta Sans", sans-serif';
  ctx.fillText('PASS HOLDER', x0, 520);
  ctx.fillText('BOOKING ID', x0 + 420, 520);
  ctx.fillText('PRICE', x0 + 660, 520);
  ctx.fillStyle = '#fff6ec';
  ctx.font = '700 28px "Plus Jakarta Sans", sans-serif';
  const name = pass.attendeeName.length > 24 ? pass.attendeeName.slice(0, 23) + '…' : pass.attendeeName;
  ctx.fillText(name, x0, 556);
  ctx.font = '600 28px "JetBrains Mono", monospace';
  ctx.fillText(`#${pass.bookingId}`, x0 + 420, 556);
  ctx.fillText(`₹${seat.price.toLocaleString('en-IN')}`, x0 + 660, 556);

  ctx.fillStyle = 'rgba(255,255,255,0.45)';
  ctx.font = '500 15px "Plus Jakarta Sans", sans-serif';
  ctx.fillText(`${seat.distanceToRamp} m from the Main Ramp · ${seat.sightlineNote}`, x0, 600);

  // Stub
  const sx = W - STUB;
  const sg = ctx.createLinearGradient(sx, 0, W, H);
  sg.addColorStop(0, '#fff6ec');
  sg.addColorStop(1, '#ffe7f1');
  ctx.fillStyle = sg;
  ctx.fillRect(sx, 0, STUB, H);

  // QR
  const payload = JSON.stringify({ e: 'BHAJAN-REPOST', b: pass.bookingId, s: seat.id, n: pass.attendeeName, i: index + 1 });
  const qr = document.createElement('canvas');
  await QRCode.toCanvas(qr, payload, { width: 250, margin: 1, color: { dark: '#1b0b3a', light: '#ffffff' }, errorCorrectionLevel: 'M' });
  roundRect(ctx, sx + (STUB - 280) / 2, 120, 280, 280, 22);
  ctx.fillStyle = '#ffffff';
  ctx.fill();
  ctx.drawImage(qr, sx + (STUB - 250) / 2, 135, 250, 250);

  ctx.textAlign = 'center';
  ctx.fillStyle = '#ff3e9a';
  ctx.font = '800 22px "Plus Jakarta Sans", sans-serif';
  ctx.fillText('ADMIT ONE', sx + STUB / 2, 82);
  ctx.fillStyle = '#1b0b3a';
  ctx.font = '800 44px "Plus Jakarta Sans", sans-serif';
  ctx.fillText(seat.label, sx + STUB / 2, 462);
  ctx.font = '600 18px "Plus Jakarta Sans", sans-serif';
  ctx.fillStyle = 'rgba(27,11,58,0.65)';
  ctx.fillText(`${sec.name} · Gate ${gateFor(seat.sectionId)}`, sx + STUB / 2, 494);
  ctx.font = '600 16px "JetBrains Mono", monospace';
  ctx.fillText(`TICKET ${index + 1}/${pass.seats.length}`, sx + STUB / 2, 552);
  ctx.font = '500 14px "Plus Jakarta Sans", sans-serif';
  ctx.fillText('Scan at entry · Non-transferable', sx + STUB / 2, 584);
  ctx.textAlign = 'left';

  ctx.restore();

  // Perforation + notches (cut out)
  ctx.save();
  ctx.globalCompositeOperation = 'destination-out';
  ctx.beginPath();
  ctx.arc(sx, 0, 26, 0, Math.PI * 2);
  ctx.arc(sx, H, 26, 0, Math.PI * 2);
  ctx.fill();
  for (let y = 40; y < H - 30; y += 22) {
    ctx.beginPath();
    ctx.arc(sx, y, 4.5, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();

  return c;
}

/** All tickets of a booking stacked in one tall PNG */
export async function renderPassPNG(pass: BookedPass): Promise<string> {
  const canvases = await Promise.all(pass.seats.map((s, i) => renderSeatTicket(pass, s, i)));
  const gap = 40;
  const out = document.createElement('canvas');
  out.width = W + gap * 2;
  out.height = canvases.length * H + (canvases.length + 1) * gap;
  const ctx = out.getContext('2d')!;
  ctx.fillStyle = '#f7efe6';
  ctx.fillRect(0, 0, out.width, out.height);
  canvases.forEach((cv, i) => {
    ctx.save();
    ctx.shadowColor = 'rgba(60,20,90,0.35)';
    ctx.shadowBlur = 30;
    ctx.shadowOffsetY = 12;
    ctx.drawImage(cv, gap, gap + i * (H + gap));
    ctx.restore();
  });
  return out.toDataURL('image/png');
}

export async function renderPreview(pass: BookedPass): Promise<string> {
  const cv = await renderSeatTicket(pass, pass.seats[0], 0);
  return cv.toDataURL('image/png');
}

function triggerDownload(href: string, filename: string) {
  const a = document.createElement('a');
  a.href = href;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
}

export async function downloadPNG(pass: BookedPass) {
  const url = await renderPassPNG(pass);
  triggerDownload(url, `Bhajan-Repost-Tickets-${pass.bookingId}.png`);
}

export async function downloadPDF(pass: BookedPass) {
  const { jsPDF } = await import('jspdf');
  const pdf = new jsPDF({ orientation: 'landscape', unit: 'px', format: [W, H], hotfixes: ['px_scaling'] });
  for (let i = 0; i < pass.seats.length; i++) {
    const cv = await renderSeatTicket(pass, pass.seats[i], i);
    if (i > 0) pdf.addPage([W, H], 'landscape');
    pdf.setFillColor(247, 239, 230);
    pdf.rect(0, 0, W, H, 'F');
    pdf.addImage(cv.toDataURL('image/png'), 'PNG', 0, 0, W, H);
  }
  pdf.save(`Bhajan-Repost-Tickets-${pass.bookingId}.pdf`);
}

export function downloadICS(pass: BookedPass) {
  const toUtc = (iso: string) => new Date(iso).toISOString().replace(/[-:]/g, '').replace(/\.\d{3}/, '');
  const seats = pass.seats.map((s) => `${SECTION_MAP[s.sectionId].name} ${s.label}`).join(', ');
  const ics = [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//Bhajan Repost//Tickets//EN',
    'BEGIN:VEVENT',
    `UID:${pass.bookingId}@bhajanrepost`,
    `DTSTAMP:${toUtc(new Date().toISOString())}`,
    `DTSTART:${toUtc(EVENT.startISO)}`,
    `DTEND:${toUtc(EVENT.endISO)}`,
    `SUMMARY:${EVENT.name} — ${EVENT.tagline}`,
    `LOCATION:${EVENT.venue}`,
    `DESCRIPTION:Booking #${pass.bookingId} · Seats: ${seats}`,
    'END:VEVENT',
    'END:VCALENDAR',
  ].join('\r\n');
  const url = URL.createObjectURL(new Blob([ics], { type: 'text/calendar' }));
  triggerDownload(url, `Bhajan-Repost-${pass.bookingId}.ics`);
  setTimeout(() => URL.revokeObjectURL(url), 2000);
}
