import mysql from 'mysql2/promise';

const OPTIONS = {
  timezone: 'Z',
  dateStrings: ['DATE'],
  decimalNumbers: true,
  charset: 'utf8mb4',
};

export const createPool = (dbConfig, extra = {}) =>
  // Tự đóng kết nối rảnh quá 1 phút, trước khi CSDL đám mây ngắt nó.
  mysql.createPool({ connectionLimit: 10, maxIdle: 9, idleTimeout: 60_000, ...OPTIONS, ...dbConfig, ...extra });

export const createConnection = (dbConfig, extra = {}) =>
  mysql.createConnection({ ...OPTIONS, ...dbConfig, ...extra });

/**
 * Bọc pool với hai thao tác: query (tự chọn kết nối) và tx (chạy trong một giao dịch).
 * retryDeadlock chỉ bật cho nơi giao dịch không gọi ra hệ thống ngoài, vì cả giao dịch sẽ chạy lại.
 */
export function createDb(pool, { retryDeadlock = false } = {}) {
  return {
    async query(sql, params, conn = pool) {
      const [result] = await conn.query(sql, params);
      return result;
    },
    async tx(work, attemptsLeft = 3) {
      const conn = await pool.getConnection();
      let retry = false;
      try {
        // READ COMMITTED: sau khi chờ khóa, giao dịch đọc được dữ liệu mới nhất thay vì ảnh chụp cũ.
        await conn.query('SET TRANSACTION ISOLATION LEVEL READ COMMITTED');
        await conn.beginTransaction();
        const result = await work(conn);
        await conn.commit();
        return result;
      } catch (error) {
        await conn.rollback();
        retry = retryDeadlock && error.code === 'ER_LOCK_DEADLOCK' && attemptsLeft > 1;
        if (!retry) throw error;
      } finally {
        conn.release();
      }
      return this.tx(work, attemptsLeft - 1);
    },
  };
}
