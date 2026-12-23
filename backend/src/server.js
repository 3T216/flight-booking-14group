import { createApp } from './app.js';
import { config } from './config.js';
import { createContainer } from './container.js';
import { startExpireOverdueJob } from './jobs/expireOverdueJob.js';

const container = createContainer();
try {
  await container.db.query('SELECT 1 FROM airline LIMIT 1');
} catch (error) {
  console.error(`Không đọc được CSDL ${config.db.host}:${config.db.port}/${config.db.database}: ${error.message}`);
  console.error('Kiểm tra backend/.env, chạy "npm run db:setup", hoặc dùng "npm run dev:local" nếu chưa cài MySQL.');
  process.exit(1);
}

const server = createApp(container).listen(config.port, (error) => {
  if (error) throw error;
  console.log(`API: http://localhost:${config.port}/api`);
});
const stopJob = startExpireOverdueJob(container.bookingService, config.expireJobIntervalMs);

const shutdown = () => {
  stopJob();
  server.close(async () => {
    await container.close();
    process.exit(0);
  });
  server.closeIdleConnections();
};
process.once('SIGINT', shutdown);
process.once('SIGTERM', shutdown);
