/** Giao diện cổng thanh toán. Số thẻ do cổng thu thập, hệ thống không nhận và không lưu (NFR04). */
export class PaymentGateway {
  /** @returns {{status: 'SUCCESS'|'FAILED', transactionId: string}} */
  async charge(_amount, _method) { throw new Error('Chưa cài đặt'); }
  /** @returns {{status: 'SUCCESS'|'FAILED', transactionId: string}} */
  async refund(_transactionId, _amount) { throw new Error('Chưa cài đặt'); }
}
