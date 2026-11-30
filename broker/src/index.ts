/**
 * Message broker component: a standalone MQTT broker (Aedes, pure Node.js).
 * Edge devices and backend services connect to it as MQTT clients.
 */
import { createServer } from 'node:net';
import { Aedes } from 'aedes';

const PORT = Number(process.env.BROKER_PORT ?? 1883);

const aedes = await Aedes.createBroker();
const server = createServer(aedes.handle);

aedes.on('client', (c) => console.log(`client connected: ${c?.id}`));
aedes.on('clientDisconnect', (c) => console.log(`client disconnected: ${c?.id}`));
aedes.on('publish', (packet, client) => {
  if (!client) return; // ignore broker-internal $SYS messages
  console.log(`${packet.topic}  <-  ${client.id}`);
});

server.listen(PORT, () => console.log(`MQTT broker listening on mqtt://localhost:${PORT}`));
