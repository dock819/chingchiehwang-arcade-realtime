# chingchiehwang-arcade-realtime

WebSocket service (Node + `ws`) that runs live games of The Mind, using rules from `@chingchiehwang/arcade-core`.

## Run locally

Create `.env` with `API_URL`, `TICKET_SECRET` and `SERVICE_SECRET` (same values as the API), then:

```sh
npm install
npm run dev   # ws://localhost:4000
```

## Messages

Every message is `{ "type": string, "payload": object }`.

| Direction | type | payload |
|---|---|---|
| client → server | `join` | `{ ticket, roomId }`, first message |
| client → server | `start` | none |
| client → server | `play` | none (plays the sender's lowest card) |
| server → client | `state` | `{ roomId, phase, members, game, result }`, with only the receiver's own hand |
| server → client | `error` | `{ code }` |

## Two plays at the same moment

Node handles one message at a time and a play has no `await`, so plays apply in arrival order and everyone sees the same result.

## Disconnects

A ping every 10 seconds catches dead connections. In the lobby the player leaves. Mid-game the game pauses for 30 seconds: if they return they get their hand back, otherwise the game ends as `abandoned`. Results are saved to the API, with one retry if it is asleep.
