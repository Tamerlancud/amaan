/**
 * EventBus abstraction. Components depend on this interface, not on MQTT,
 * so the transport could be swapped (Redis pub/sub, Kafka, in-process) by
 * writing one more adapter class.
 */
import mqtt from 'mqtt';

export type Handler<T = any> = (payload: T, topic: string) => void | Promise<void>;

export interface EventBus {
  publish<T>(topic: string, payload: T): void;
  subscribe<T>(topic: string, handler: Handler<T>): void;
}

export class MqttEventBus implements EventBus {
  private client: mqtt.MqttClient;
  private handlers = new Map<string, Handler[]>();

  constructor(clientId: string, url = process.env.BROKER_URL ?? 'mqtt://127.0.0.1:1883') {
    // mqtt.js reconnects automatically, so start order of processes does not matter.
    this.client = mqtt.connect(url, { clientId, reconnectPeriod: 1000 });
    this.client.on('connect', () => {
      console.log(`[bus] ${clientId} connected to ${url}`);
      for (const topic of this.handlers.keys()) this.client.subscribe(topic, { qos: 1 });
    });
    this.client.on('error', (err) => console.error(`[bus] ${err.message}`));
    this.client.on('message', (topic, buf) => {
      let payload: unknown;
      try {
        payload = JSON.parse(buf.toString());
      } catch {
        console.warn(`[bus] dropped non-JSON message on ${topic}`);
        return;
      }
      for (const h of this.handlers.get(topic) ?? []) {
        Promise.resolve(h(payload, topic)).catch((e) => console.error(`[bus] handler for ${topic} failed:`, e));
      }
    });
  }

  get connected(): boolean {
    return this.client.connected;
  }

  publish<T>(topic: string, payload: T): void {
    this.client.publish(topic, JSON.stringify(payload), { qos: 1 });
  }

  subscribe<T>(topic: string, handler: Handler<T>): void {
    const list = this.handlers.get(topic) ?? [];
    list.push(handler as Handler);
    this.handlers.set(topic, list);
    if (this.client.connected) this.client.subscribe(topic, { qos: 1 });
  }
}
