/**
 * Edge simulator control page (http://localhost:4001).
 * Buttons publish detection metadata to the broker, as a camera edge device would.
 */
import express from 'express';
import { fileURLToPath } from 'node:url';
import { EdgePublisher } from './publisher.ts';
import { CAMERAS } from './cameras.ts';
import { EVENT_TYPES, type EventType } from '../../shared/src/index.ts';

const PORT = Number(process.env.EDGE_PORT ?? 4001);
const app = express();
const publisher = new EdgePublisher();

app.use(express.json());
app.use(express.static(fileURLToPath(new URL('../public', import.meta.url))));

app.get('/cameras', (_req, res) => res.json(CAMERAS));
app.get('/status', (_req, res) => res.json({ brokerConnected: publisher.brokerConnected }));

app.post('/simulate', (req, res) => {
  const { cameraId, type, confidence } = req.body ?? {};
  const cam = CAMERAS.find((c) => c.cameraId === cameraId);
  if (!cam) return res.status(400).json({ error: 'unknown camera' });
  if (!EVENT_TYPES.includes(type)) return res.status(400).json({ error: 'unknown type' });
  if (!publisher.brokerConnected) {
    console.error('NOT published: edge simulator is not connected to the MQTT broker (is the [broker] process running?)');
    return res.status(503).json({ error: 'Not connected to the MQTT broker. Check the [broker] lines in the terminal.' });
  }
  const conf = typeof confidence === 'number' ? confidence : 0.85 + Math.random() * 0.1;
  const event = publisher.publishDetection(cam.cameraId, cam.zone, type as EventType, conf);
  console.log(`published ${event.type} @ ${cam.zoneName} (${event.confidence})`);
  res.json(event);
});

app.listen(PORT, () => console.log(`Edge simulator control page: http://localhost:${PORT}`));
