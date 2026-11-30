/**
 * Host process for the backend components. Each service lives in its own folder
 * and talks to the others through broker topics (events). Commands from the
 * browser arrive as REST calls through this gateway.
 */
import { createServer, type RequestListener } from 'node:http';
import { config } from './config.ts';
import { openDatabase } from './db/db.ts';
import { seedIfEmpty } from './db/seed.ts';
import { createSocket } from './socket.ts';
import { createApp } from './app.ts';
import type { ServiceContext } from './context.ts';
import { MqttEventBus } from '../../broker/src/eventBus.ts';
import { AuditLog } from '../../audit-log/src/index.ts';
import { IncidentService } from '../../incident-service/src/index.ts';
import { AlertService } from '../../alert-service/src/index.ts';
import { ReportService } from '../../report-service/src/index.ts';
import { NotificationService } from '../../notification-service/src/index.ts';
import { RetentionJob } from '../../retention-job/src/index.ts';

const db = openDatabase();
seedIfEmpty(db);

// Express is attached below; Socket.io wraps this handler so /socket.io requests never reach Express.
let handleRequest: RequestListener = (_req, res) => res.end();
const http = createServer((req, res) => handleRequest(req, res));
const ctx: ServiceContext = {
  db,
  bus: new MqttEventBus(`api-gateway-${process.pid}`),
  notifier: createSocket(http),
  audit: new AuditLog(db),
};

const incidents = new IncidentService(ctx);
const alerts = new AlertService(ctx, config.escalationSeconds);
const reports = new ReportService(ctx, incidents);
const notifications = new NotificationService(ctx, incidents);
const retention = new RetentionJob(ctx, config.retentionDays, config.retentionIntervalSeconds);

incidents.start();
alerts.start();
reports.start();
retention.start();

handleRequest = createApp(ctx, { incidents, reports, notifications, retention });
http.listen(config.port, () => {
  console.log(`API gateway on http://localhost:${config.port}  (escalation ${config.escalationSeconds}s, retention ${config.retentionDays}d every ${config.retentionIntervalSeconds}s)`);
});
