export const PORT = Number(process.env.PORT) || 4000;
export const API_URL = process.env.API_URL || 'http://localhost:3000';
export const TICKET_SECRET = process.env.TICKET_SECRET;
export const SERVICE_SECRET = process.env.SERVICE_SECRET;

export const RECONNECT_GRACE_MS = 30 * 1000;
export const HEARTBEAT_MS = 10 * 1000;
