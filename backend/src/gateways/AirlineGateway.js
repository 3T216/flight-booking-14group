import { AppError } from '../domain/errors.js';

/**
 * Giao diện chung tới hệ thống của một hãng bay (mẫu Adapter, Strategy).
 * Thêm hãng mới: viết một adapter kế thừa lớp này rồi đăng ký ở container.js.
 */
export class AirlineGateway {
  /** @returns mảng {flightNo, aircraft, from, to, date, departTime, durationMin, fares: [{fareClass, adultFare, seatsLeft}]} */
  async search(_criteria) { throw new Error('Chưa cài đặt'); }
  /** @returns {{takenSeats: string[]}} */
  async getSeatMap(_flightNo, _date) { throw new Error('Chưa cài đặt'); }
  /**
   * Giữ chỗ và ghế cho các chặng cùng hãng, dùng chung một mã đặt chỗ.
   * Lỗi: SEAT_TAKEN (details.seats), FARE_SOLD_OUT.
   * @returns {{pnr: string, holdUntil: Date}}
   */
  async hold(_request) { throw new Error('Chưa cài đặt'); }
  /** @returns {{fareTotal: number}} tổng giá vé hiện tại của mã đặt chỗ */
  async reprice(_pnr) { throw new Error('Chưa cài đặt'); }
  /** @returns mảng {flightNo, date, paxSeq, ticketNo} */
  async issue(_pnr) { throw new Error('Chưa cài đặt'); }
  /** Hủy và trả ghế; gọi lại nhiều lần không lỗi. */
  async cancel(_pnr) { throw new Error('Chưa cài đặt'); }
}

/** Bọc một adapter: thao tác nào quá thời gian thì báo AIRLINE_TIMEOUT (NFR02). */
export class TimeLimitedAirlineGateway extends AirlineGateway {
  constructor(inner, timeoutMs) {
    super();
    this.inner = inner;
    this.timeoutMs = timeoutMs;
  }

  search(criteria) { return this.#limit(this.inner.search(criteria)); }
  getSeatMap(flightNo, date) { return this.#limit(this.inner.getSeatMap(flightNo, date)); }
  hold(request) { return this.#limit(this.inner.hold(request)); }
  reprice(pnr) { return this.#limit(this.inner.reprice(pnr)); }
  issue(pnr) { return this.#limit(this.inner.issue(pnr)); }
  cancel(pnr) { return this.#limit(this.inner.cancel(pnr)); }

  async #limit(promise) {
    let timer;
    const timeout = new Promise((_, reject) => {
      timer = setTimeout(
        () => reject(new AppError('AIRLINE_TIMEOUT', 'Hệ thống của hãng không phản hồi. Vui lòng thử lại sau.')),
        this.timeoutMs,
      );
    });
    try {
      return await Promise.race([promise, timeout]);
    } finally {
      clearTimeout(timer);
    }
  }
}
