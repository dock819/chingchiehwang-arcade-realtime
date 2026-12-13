import {
  createGame,
  playCard,
  nextLevel,
  getPlayerView,
  isGameOver,
  MindStatus,
  MIN_PLAYERS,
  MAX_PLAYERS
} from '@chingchiehwang/arcade-core';
import * as api from './api.js';
import { RECONNECT_GRACE_MS } from './config.js';

export class Room {
  constructor(id) {
    this.id = id;
    this.phase = 'lobby';
    this.members = new Map();
    this.game = null;
    this.result = null;
  }

  join(user, ws) {
    let member = this.members.get(user.id);
    if (!member) {
      if (this.phase !== 'lobby') throw new Error('already_started');
      if (this.members.size >= MAX_PLAYERS) throw new Error('room_full');
      member = { id: user.id, name: user.name };
      this.members.set(user.id, member);
    }

    clearTimeout(member.graceTimer);
    member.ws = ws;
    member.connected = true;
    ws.userId = user.id;
    ws.room = this;
    this.broadcast();
  }

  leave(ws) {
    const member = this.members.get(ws.userId);
    if (member?.ws !== ws) return;
    member.ws = null;
    member.connected = false;

    if (this.phase === 'lobby') {
      this.members.delete(member.id);
    } else if (this.phase === 'playing') {
      member.graceTimer = setTimeout(() => {
        if (this.phase === 'playing') this.finish('abandoned');
      }, RECONNECT_GRACE_MS);
    }
    this.broadcast();
  }

  start() {
    if (this.phase !== 'lobby') return;
    const players = [...this.members.values()].map((m) => ({ id: m.id, name: m.name }));
    if (players.length < MIN_PLAYERS) {
      throw new Error('not_enough_players');
    }

    this.game = createGame(players.map((p) => p.id));
    this.phase = 'playing';
    api.startRoom(this.id, players);
    this.broadcast();
  }

  play(userId) {
    if (this.phase !== 'playing') {
      throw new Error('not_playing');
    }
    if ([...this.members.values()].some((m) => !m.connected)) {
      throw new Error('paused');
    }

    this.game = playCard(this.game, userId);
    this.afterChange();
  }

  afterChange() {
    if (isGameOver(this.game)) {
      this.finish(this.game.status);
      return;
    }
    if (this.game.status === MindStatus.LEVEL_CLEARED) this.game = nextLevel(this.game);
    this.broadcast();
  }

  finish(outcome) {
    this.phase = 'finished';
    this.result = { outcome: outcome, level: this.game.level, livesLeft: this.game.lives };
    this.broadcast();
    api.finishRoom(this.id, this.result);
  }

  viewFor(userId) {
    return {
      roomId: this.id,
      phase: this.phase,
      members: [...this.members.values()].map((m) => ({ id: m.id, name: m.name, connected: m.connected })),
      game: this.game ? getPlayerView(this.game, userId) : null,
      result: this.result
    };
  }

  broadcast() {
    for (const member of this.members.values()) {
      if (member.connected) {
        member.ws.send(JSON.stringify({ type: 'state', payload: this.viewFor(member.id) }));
      }
    }
  }
}
