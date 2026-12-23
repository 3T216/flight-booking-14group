import { createDB } from 'mysql-memory-server';

/** Một MySQL dùng chung; mỗi tệp kiểm thử tạo CSDL riêng. Đặt TEST_DB_PORT để dùng MySQL có sẵn. */
export default async function setup(project) {
  const env = process.env;
  if (env.TEST_DB_PORT) {
    project.provide('db', {
      host: env.TEST_DB_HOST ?? '127.0.0.1',
      port: Number(env.TEST_DB_PORT),
      user: env.TEST_DB_USER ?? 'root',
      password: env.TEST_DB_PASSWORD ?? '',
      ...(env.TEST_DB_SSL === 'true' && { ssl: { minVersion: 'TLSv1.2', verifyIdentity: true } }),
    });
    return undefined;
  }
  const db = await createDB({ version: '8.4.x' });
  project.provide('db', { host: '127.0.0.1', port: db.port, user: db.username, password: '' });
  return () => db.stop();
}
