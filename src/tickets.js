import { createHmac, timingSafeEqual } from 'node:crypto';
import { TICKET_SECRET } from './config.js';

export function verifyTicket(ticket) {
  const [data, signature] = ticket.split('.');

  const expected = createHmac('sha256', TICKET_SECRET).update(data).digest();
  const given = Buffer.from(signature, 'base64url');
  if (given.length !== expected.length || !timingSafeEqual(given, expected)) return null;

  const payload = JSON.parse(Buffer.from(data, 'base64url').toString('utf8'));
  if (payload.exp < Date.now()) return null;
  return { id: payload.sub, name: payload.name };
}
