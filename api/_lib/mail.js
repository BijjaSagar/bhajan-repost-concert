import nodemailer from 'nodemailer';
import { PDFDocument, StandardFonts, rgb } from 'pdf-lib';
import QRCode from 'qrcode';
import { EVENT, TIERS } from '../../shared/event.js';

const env = process.env;
export const mailOn = () => Boolean(env.GMAIL_USER && env.GMAIL_APP_PASSWORD);

// The PDF's built-in fonts hold Latin letters only; anything else would stop the file being made.
const latin = (s) => String(s).replace(/[^\x20-\x7e\xa0-\xff]/g, '').trim();

/** One page for each pass, each with its own QR code. */
export async function ticketPdf(b) {
  const pdf = await PDFDocument.create();
  const [plain, bold] = await Promise.all([pdf.embedFont(StandardFonts.Helvetica), pdf.embedFont(StandardFonts.HelveticaBold)]);
  const ink = rgb(0.11, 0.05, 0.19);
  for (const [i, t] of b.tickets.entries()) {
    const page = pdf.addPage([320, 500]);
    const line = (text, y, size, font = plain) => {
      const s = latin(text);
      page.drawText(s, { x: (320 - font.widthOfTextAtSize(s, size)) / 2, y, size, font, color: ink });
    };
    line(EVENT.nameLatin, 456, 26, bold);
    line(EVENT.line, 436, 11);
    line(`${EVENT.day}, ${EVENT.date}, ${EVENT.time}`, 414, 11, bold);
    line(EVENT.venue, 398, 10);
    const png = await pdf.embedPng(await QRCode.toBuffer(t.code, { width: 600, margin: 1, errorCorrectionLevel: 'M' }));
    page.drawImage(png, { x: 45, y: 148, width: 230, height: 230 });
    line(`${TIERS[t.tier].name.toUpperCase()} PASS`, 122, 18, bold);
    line(t.code, 102, 12);
    line(latin(b.name) || 'Guest', 82, 12);
    line(`Pass ${i + 1} of ${b.tickets.length}`, 66, 10);
    line('This QR code lets one person in, once. Do not share it.', 36, 9);
    line(`Questions: ${EVENT.phone}`, 22, 9);
  }
  return Buffer.from(await pdf.save());
}

/**
 * Sends the buyer their PDF, and the organiser a note of the booking.
 * With `again` set, sends only the buyer's copy, to that address.
 * True when the buyer's mail was accepted.
 */
export async function mailBooking(b, again) {
  if (!mailOn()) return false;
  const buyer = again || b.email;
  try {
    const transport = nodemailer.createTransport({
      service: 'gmail',
      auth: { user: env.GMAIL_USER, pass: env.GMAIL_APP_PASSWORD.replace(/\s/g, '') },
      connectionTimeout: 5000, greetingTimeout: 5000, socketTimeout: 8000,
    });
    const from = { name: EVENT.nameLatin, address: env.GMAIL_USER };
    const attachments = [{ filename: `Bhajan-Repost-${b.tickets.length}-pass.pdf`, content: await ticketPdf(b), contentType: 'application/pdf' }];
    const count = `${b.tickets.length} pass${b.tickets.length > 1 ? 'es' : ''}`;
    const link = `${EVENT.site}/t/${b.token}`;
    const mails = again ? [] : [{
      from, to: env.NOTIFY_EMAIL || env.GMAIL_USER, attachments,
      subject: `New booking: ${count}, Rs. ${b.amount} (${b.name})`,
      text: [`${count}: ${b.qty.gold} Gold, ${b.qty.silver} Silver`, `Name: ${b.name}`, `Mobile: ${b.phone}`, `Email: ${b.email || 'not given'}`, `Amount: Rs. ${b.amount} (${b.via})`, `Reference: ${b.ref || '-'}`, `Ticket: ${link}`].join('\n'),
    }];
    if (buyer) mails.push({
      from, to: buyer, replyTo: env.NOTIFY_EMAIL || env.GMAIL_USER, attachments,
      subject: `Your ticket: ${EVENT.nameLatin}, ${EVENT.date}`,
      text: [
        `Namaskar ${b.name},`, '',
        `Your ${count} for ${EVENT.name} (${EVENT.nameLatin}) ${b.tickets.length > 1 ? 'are' : 'is'} confirmed.`,
        `${EVENT.day}, ${EVENT.date}, ${EVENT.time}`, EVENT.venue, '',
        'Your ticket is attached as a PDF. Show the QR code at the gate. You can also open it here:', link, '',
        'Keep it private. Each QR code lets one person in, once.', `Questions: ${EVENT.phone}`,
      ].join('\n'),
    });
    const sent = await Promise.allSettled(mails.map((m) => transport.sendMail(m)));
    for (const r of sent) if (r.status === 'rejected') console.error('email', r.reason.message);
    return Boolean(buyer) && sent.at(-1).status === 'fulfilled';
  } catch (e) {
    console.error('email', e.message); // a failed email must never block a ticket
    return false;
  }
}
