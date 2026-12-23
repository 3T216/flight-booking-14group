import { readFile } from 'node:fs/promises';
import { createConnection } from './pool.js';
import { seed } from './seed.js';

/** Tạo CSDL, 17 bảng và dữ liệu mẫu. Với reset = true, CSDL cũ bị xóa trước. */
export async function setupDatabase(dbConfig, { reset = false, bcryptRounds = 10, passwords } = {}) {
  const { database, ...server } = dbConfig;
  if (!/^\w+$/.test(database)) throw new Error('Tên CSDL chỉ gồm chữ cái, chữ số và dấu gạch dưới.');
  const conn = await createConnection(server, { multipleStatements: true });
  try {
    if (reset) await conn.query(`DROP DATABASE IF EXISTS ${database}`);
    await conn.query(
      `CREATE DATABASE IF NOT EXISTS ${database} CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci`,
    );
    await conn.query(`USE ${database}`);
    await conn.query(await readFile(new URL('./schema.sql', import.meta.url), 'utf8'));
    const [[{ n }]] = await conn.query('SELECT COUNT(*) AS n FROM airline');
    if (n === 0) await seed(conn, { bcryptRounds, passwords });
    return { seeded: n === 0 };
  } finally {
    await conn.end();
  }
}
