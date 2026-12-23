/** Quét đơn quá hạn giữ chỗ định kỳ (NFR03). @returns hàm dừng */
export function startExpireOverdueJob(bookingService, intervalMs) {
  let running = false;
  const timer = setInterval(async () => {
    if (running) return;
    running = true;
    try {
      const count = await bookingService.expireOverdue();
      if (count > 0) console.log(`Đã cho hết hạn ${count} đơn giữ chỗ.`);
    } catch (error) {
      console.error('Lỗi khi quét đơn quá hạn:', error.message);
    } finally {
      running = false;
    }
  }, intervalMs);
  return () => clearInterval(timer);
}
