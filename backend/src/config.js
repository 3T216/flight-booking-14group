import { fileURLToPath } from 'node:url';

const env = process.env;
const production = env.NODE_ENV === 'production';

if (production && !env.JWT_SECRET) {
  throw new Error('Thiếu biến môi trường JWT_SECRET khi chạy ở chế độ production.');
}

export const config = {
  port: Number(env.PORT ?? 3000),
  db: {
    host: env.DB_HOST ?? '127.0.0.1',
    port: Number(env.DB_PORT ?? 3306),
    user: env.DB_USER ?? 'root',
    password: env.DB_PASSWORD ?? '',
    database: env.DB_NAME ?? 'flight_booking',
    // MySQL trên đám mây (như TiDB Cloud) bắt buộc TLS.
    ssl: env.DB_SSL === 'true' ? { minVersion: 'TLSv1.2', verifyIdentity: true } : undefined,
  },
  /** Khi vận hành, máy chủ phục vụ luôn giao diện đã build; khi phát triển thì Vite làm việc này. */
  staticDir: production ? fileURLToPath(new URL('../../frontend/dist', import.meta.url)) : undefined,
  jwtSecret: env.JWT_SECRET || 'dev-only-secret-change-me',
  jwtExpiresIn: '8h',
  bcryptRounds: 10,
  airlineTimeoutMs: Number(env.AIRLINE_TIMEOUT_MS ?? 5000),
  expireJobIntervalMs: 30_000,
  /** Công tắc tạo lỗi chỉ dùng để kiểm thử, luôn tắt khi vận hành trừ khi bật rõ ràng. */
  testSwitches: env.ENABLE_TEST_SWITCHES ? env.ENABLE_TEST_SWITCHES === 'true' : !production,
};
