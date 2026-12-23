import { assertStatus, STATUS } from '../domain/bookingStatus.js';
import { AppError, validationError } from '../domain/errors.js';
import { replaceFare } from '../domain/priceCalculator.js';
import { changeStatus, CUSTOMER, groupByAirline, SYSTEM } from './bookingWorkflow.js';

export const PAYMENT_METHODS = Object.freeze({
  CARD: 'Thẻ quốc tế (Visa, Mastercard, JCB)',
  QR: 'Chuyển khoản QR ngân hàng',
  WALLET: 'Ví điện tử',
});

export class PaymentService {
  constructor({ bookings, bookingService, ticketService, gateways, paymentGateway, clock }) {
    Object.assign(this, { bookings, bookingService, ticketService, gateways, paymentGateway, clock });
  }

  /** CO6 makePayment: xác nhận lại giá, thu tiền rồi xuất vé. */
  async confirmPayment(customerId, bookingId, { method, acceptedTerms }) {
    if (!Object.hasOwn(PAYMENT_METHODS, String(method))) throw validationError('Vui lòng chọn phương thức thanh toán.');
    if (acceptedTerms !== true) throw validationError('Vui lòng xác nhận đã đọc điều kiện hạng giá.');
    await this.#assertPayable(customerId, bookingId);

    let charge = null;
    let failure;
    try {
      failure = await this.bookings.tx(async (conn) => {
        const booking = await this.bookings.lockById(bookingId, conn);
        assertStatus(booking, STATUS.ON_HOLD);
        const fare = await this.#currentFare(booking);
        const now = this.clock();
        if (fare !== booking.priceLines.fare) {
          const newPrice = replaceFare(booking.priceLines, fare);
          await this.bookings.setPendingPrice(booking.id, newPrice, now, conn);
          return new AppError('PRICE_CHANGED', 'Hãng vừa thay đổi giá vé. Bạn chưa bị thu tiền.', {
            oldTotal: booking.total, newTotal: newPrice.total, difference: newPrice.total - booking.total,
          });
        }
        const result = await this.paymentGateway.charge(booking.total, method);
        await this.bookings.addPayment(booking.id, { ...result, type: 'CHARGE', amount: booking.total, method, paidAt: now }, conn);
        if (result.status !== 'SUCCESS') {
          await this.bookings.addLog(booking.id, { actor: CUSTOMER, action: 'Thanh toán thất bại', now }, conn);
          return new AppError('PAYMENT_FAILED', 'Thanh toán không thành công. Bạn có thể thử lại hoặc đổi phương thức.');
        }
        charge = { ...result, amount: booking.total };
        await changeStatus(this.bookings, booking, STATUS.PAID, {
          actor: CUSTOMER, action: 'Thanh toán', note: PAYMENT_METHODS[method], now,
        }, conn);
        return null;
      });
    } catch (error) {
      // Đã thu tiền mà không lưu được đơn thì trả lại ngay.
      if (charge) await this.paymentGateway.refund(charge.transactionId, charge.amount);
      throw error;
    }
    if (failure) throw failure;
    return this.ticketService.issueTicket(bookingId, SYSTEM);
  }

  /** CO6 acceptNewPrice: khách đồng ý đúng số tiền đã được báo (QT07). */
  async acceptNewPrice(customerId, bookingId, newTotal) {
    await this.#assertPayable(customerId, bookingId);
    await this.bookings.tx(async (conn) => {
      const booking = await this.bookings.lockById(bookingId, conn);
      assertStatus(booking, STATUS.ON_HOLD);
      if (booking.pendingTotal === null || booking.pendingTotal !== newTotal) {
        throw new AppError('INVALID_STATE', 'Giá mới không khớp với giá hãng vừa báo. Vui lòng tải lại trang.');
      }
      const now = this.clock();
      await this.bookings.setPrice(booking.id, { ...booking.pendingPriceLines, total: booking.pendingTotal }, now, conn);
      await this.bookings.addLog(booking.id, {
        actor: CUSTOMER, action: 'Đồng ý giá mới', note: `${booking.total.toLocaleString('vi-VN')} ₫ → ${newTotal.toLocaleString('vi-VN')} ₫`, now,
      }, conn);
    });
    return this.bookings.findById(bookingId);
  }

  async #assertPayable(customerId, bookingId) {
    const booking = await this.bookingService.getOwned(customerId, bookingId);
    if (booking.status === STATUS.EXPIRED) {
      throw new AppError('HOLD_EXPIRED', 'Đơn đã hết hạn giữ chỗ, ghế đã được trả lại. Vui lòng đặt lại.');
    }
    assertStatus(booking, STATUS.ON_HOLD);
  }

  async #currentFare(booking) {
    let fare = 0;
    for (const { airlineCode, pnr } of groupByAirline(booking.segments)) {
      fare += (await this.gateways[airlineCode].reprice(pnr)).fareTotal;
    }
    return fare;
  }
}
