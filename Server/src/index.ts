import { createGameServer } from './server';

const port = Number(process.env.PORT || 2567);
const server = createGameServer();
server.listen(port).then(() => {
    console.log(`Tic Tac Toe server listening on http://localhost:${port}`);
}).catch((error) => {
    console.error(error);
    process.exitCode = 1;
});
