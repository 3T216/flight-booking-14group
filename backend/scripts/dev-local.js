// Chạy API với MySQL 8 tạm thời, không cần cài MySQL. Dữ liệu mất khi tắt.
import { createDB } from 'mysql-memory-server';

console.log('Đang khởi động MySQL tạm thời (lần đầu cần tải khoảng vài trăm MB)...');
const db = await createDB({ version: '8.4.x', dbName: 'flight_booking' });
Object.assign(process.env, {
  DB_HOST: '127.0.0.1', DB_PORT: String(db.port), DB_USER: db.username, DB_PASSWORD: '', DB_NAME: 'flight_booking',
});

const { config } = await import('../src/config.js');
const { setupDatabase } = await import('../src/db/setup.js');
await setupDatabase(config.db);
await import('../src/server.js');
