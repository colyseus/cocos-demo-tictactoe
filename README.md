# Cocos Demo - Tic Tac Toe

A two-player game built with Cocos Creator 3.8.8 and Colyseus 0.18.

## Run locally

Use Node.js 22 or newer and Cocos Creator 3.8.8. From the project root:

```sh
npm ci
npm ci --prefix Server
npm start --prefix Server
```

The first command copies the locked `@colyseus/sdk` browser bundle into the project's Cocos extension. Run it before opening Creator. The game server listens on port 2567.

Open this folder in Creator, open `assets/main.scene`, and preview it in two browser tabs. Click or tap **touch to start** in each tab. The first player waits for the second, then both see the same board. The second player takes the first turn.

Each turn lasts 10 seconds. If it expires, the server plays the first empty cell. After a win or draw, the game returns to the menu after five seconds; start again in both tabs for another round.

## Connections

The `SceneManager` component on the scene's Canvas has `serverURL`, `port`, and `useSSL` properties. The defaults connect to `http://localhost:2567`. For another device, use the server machine's LAN address. For an HTTPS-hosted game, use a server with TLS and enable `useSSL` with its HTTPS port.

A temporary connection loss pauses play and gives the player 20 seconds to reconnect. The SDK retries automatically and restores the same board. Refreshing or closing the page does not resume that session. An explicit room leave forfeits the game; a dropped connection forfeits once the reconnect window expires.

The server owns move validation, turns, results, and the countdown. The client redraws the nine cells from synchronized state, including after reconnection.

## Tests

```sh
npm test --prefix Server
```

The tests start a real WebSocket server and two SDK clients. They cover wins, draws, invalid and out-of-turn moves, a full room, reconnection, voluntary departure, and the turn timeout. A component test also checks that a failed reconnect attempt keeps the room alive.

To check the Cocos client, build **Web Desktop**, serve the output over HTTP, and play in two tabs. During a round, set one tab to **Offline** in Chrome DevTools, wait for a failed reconnect attempt, then restore the connection within 20 seconds. Both boards should remain intact and play should resume. A failed retry must not send the player back to the menu.

The Web Desktop build and two-tab play were checked with Creator 3.8.8. Native and mini-game targets have not been tested.
