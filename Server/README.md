# Tic Tac Toe server

Requires Node.js 22 or newer.

```sh
npm ci
npm start
```

Listens on port 2567 by default. Set `PORT` to use another port.

- `src/server.ts` creates the server and registers the `tictactoe` room.
- `src/rooms/tictactoe.ts` holds synchronized state, validates moves, manages the 10-second turn timer, and allows 20 seconds for reconnection.
- `src/index.ts` starts the server.

Run `npm test` for the WebSocket integration tests. Run `npm run build` to compile TypeScript into `lib/`.

See the [project README](../README.md) for Cocos client setup.
