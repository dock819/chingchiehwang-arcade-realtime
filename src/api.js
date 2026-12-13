import { setTimeout } from 'node:timers/promises';
import { API_URL, SERVICE_SECRET } from './config.js';

async function api(path, method = 'GET', body) {
  try {
    const res = await fetch(API_URL + path, {
      method: method,
      headers: { 'Content-Type': 'application/json', Secret: SERVICE_SECRET },
      body: body ? JSON.stringify(body) : undefined
    });
    return { status: res.status, data: await res.json() };
  } catch {
    return { status: 503, data: { error: 'Could not reach the API' } };
  }
}

export function getRoom(id) {
  return api('/internal/rooms/' + id);
}

export function startRoom(id, players) {
  return api('/internal/rooms/' + id + '/start', 'POST', { players: players });
}

export async function finishRoom(id, result) {
  const res = await api('/internal/rooms/' + id + '/finish', 'POST', result);
  if (res.status !== 200) {
    await setTimeout(60 * 1000);
    await api('/internal/rooms/' + id + '/finish', 'POST', result);
  }
}
