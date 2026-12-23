// Tạo CSDL và dữ liệu mẫu. "npm run db:setup -- --reset" xóa CSDL cũ rồi tạo lại.
import { config } from '../src/config.js';
import { setupDatabase } from '../src/db/setup.js';

const passwords = { staff: process.env.SEED_STAFF_PASSWORD, manager: process.env.SEED_MANAGER_PASSWORD };
if (process.env.NODE_ENV === 'production' && !(passwords.staff && passwords.manager)) {
  // Mật khẩu mẫu nằm công khai trong README nên không được dùng trên máy chủ thật.
  throw new Error('Thiếu SEED_STAFF_PASSWORD hoặc SEED_MANAGER_PASSWORD khi chạy ở chế độ production.');
}

const reset = process.argv.includes('--reset');
const { seeded } = await setupDatabase(config.db, { reset, passwords });
console.log(`CSDL "${config.db.database}" đã sẵn sàng${seeded ? ', đã nạp dữ liệu mẫu' : ' (giữ nguyên dữ liệu cũ)'}.`);
