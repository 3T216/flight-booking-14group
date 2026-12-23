import { randomUUID } from 'node:crypto';
import { PaymentGateway } from '../PaymentGateway.js';

const newTransactionId = () => `TXN${randomUUID().replaceAll('-', '')}`;

/** Cổng thanh toán giả lập: không thu tiền thật. */
export class SimulatedPaymentGateway extends PaymentGateway {
  constructor({ switches }) {
    super();
    this.switches = switches;
  }

  async charge() {
    const failed = await this.switches.consume('PAYMENT_FAILED');
    return { status: failed ? 'FAILED' : 'SUCCESS', transactionId: newTransactionId() };
  }

  async refund() {
    return { status: 'SUCCESS', transactionId: newTransactionId() };
  }
}
