import { randomUUID } from 'node:crypto';
import { MqttEventBus } from '../../broker/src/eventBus.ts';
import { TOPICS, type DetectionEvent, type EventType } from '../../shared/src/index.ts';

/**
 * Simulates the camera's edge device. In a real deployment the video is analysed
 * ON the device and only this small metadata object leaves it. There is
 * deliberately no field for frames, images or faces.
 */
export class EdgePublisher {
  private bus = new MqttEventBus(`edge-simulator-${process.pid}`);

  get brokerConnected(): boolean {
    return this.bus.connected;
  }

  publishDetection(cameraId: string, zone: string, type: EventType, confidence: number): DetectionEvent {
    const event: DetectionEvent = {
      eventId: randomUUID(),
      cameraId,
      zone,
      type,
      confidence: Math.round(confidence * 100) / 100,
      timestamp: new Date().toISOString(),
    };
    this.bus.publish(TOPICS.DETECTION, event);
    return event;
  }
}
