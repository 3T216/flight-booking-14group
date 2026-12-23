// Tạo CSDL và dữ liệu mẫu. "npm run db:setup -- --reset" xóa CSDL cũ rồi tạo lại.
import { config } from '../src/config.js';
import { setupDatabase } from '../src/db/setup.js';

const reset = process.argv.includes('--reset');
const { seeded } = await setupDatabase(config.db, { reset });
console.log(`CSDL "${config.db.database}" đã sẵn sàng${seeded ? ', đã nạp dữ liệu mẫu' : ' (giữ nguyên dữ liệu cũ)'}.`);
