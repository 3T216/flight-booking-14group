import { assertStatus, STATUS } from '../domain/bookingStatus.js';
import { AppError, validationError } from '../domain/errors.js';
import { localDate, VIETNAM_OFFSET } from '../domain/flightTime.js';
import { checkPassenger, PAX_LABEL, paxTypesOf } from '../domain/passportRules.js';
import { calculatePrice } from '../domain/priceCalculator.js';
import { seatRuleViolation } from '../domain/seatRules.js';
import { changeStatus, CUSTOMER, groupByAirline, holdRequest, releaseQuietly, SYSTEM } from './bookingWorkflow.js';
import { cleanEmail, cleanPhone, cleanText, isEmail, isPhone, requireValid } from './validators.js';

export const HOLD_LIMIT = 2;
export const HOLD_MINUTES = 15;
const DRAFT_LIFETIME_MS = 24 * 3_600_000;

export const CANCEL_REASONS = Object.freeze({
  CHANGE_PLAN: 'Thay đổi kế hoạch',
  WRONG_INFO: 'Sai thông tin đặt vé',
  HEALTH: 'Lý do sức khỏe',
  VISA: 'Không được cấp thị thực',
  OTHER: 'Lý do khác',
});

const notFound = () => new AppError('NOT_FOUND', 'Không tìm thấy đơn.');

export class BookingService {
  constructor({ bookings, searchService, gateways, clock }) {
    Object.assign(this, { bookings, searchService, gateways, clock });
  }

  /** CO2 selectFare: tạo đơn "Nháp" với 1 hoặc 2 chặng bay, lấy lại giá từ hãng. */
  async createDraft(customerId, { flights, adults = 1, children = 0, infants = 0 }) {
    const counts = { adults, children, infants };
    this.searchService.checkPaxCounts(counts);
    if (!Array.isArray(flights) || flights.length < 1 || flights.length > 2) {
      throw validationError('Đơn phải có một hoặc hai chặng bay.');
    }
    const offers = await Promise.all(flights.map((f) => this.searchService.findOffer(f?.flightId, counts)));
    const segments = offers.map((offer, i) => {
      const fare = offer.fares.find((f) => f.id === flights[i].fareId);
      if (!fare) throw validationError('Hạng giá không hợp lệ.');
      if (!fare.available) {
        throw new AppError('FARE_SOLD_OUT', `Hạng ${fare.name} của chuyến ${offer.flightNo} không còn đủ chỗ.`);
      }
      return { ...offer, fareClass: fare.id, adultFare: fare.adultFare, freeSeat: fare.freeSeat };
    });
    if (segments.length === 2) {
      const [out, back] = segments;
      if (back.from !== out.to || back.to !== out.from) throw validationError('Chuyến về phải ngược hành trình chuyến đi.');
      if (back.departAtUtc <= out.arriveAtUtc) throw validationError('Chuyến về phải khởi hành sau khi chuyến đi hạ cánh.');
    }
    const now = this.clock();
    const price = calculatePrice(segments, { ADT: adults, CHD: children, INF: infants });
    const id = await this.bookings.tx(async (conn) => {
      const bookingId = await this.bookings.insertDraft({
        customerId, tripType: segments.length === 2 ? 'ROUND_TRIP' : 'ONE_WAY', ...counts, price, segments, now,
      }, conn);
      await this.bookings.addLog(bookingId, { actor: CUSTOMER, to: STATUS.DRAFT, action: 'Tạo đơn', now }, conn);
      return bookingId;
    });
    return this.bookings.findById(id);
  }

  async getOwned(customerId, bookingId) {
    const booking = await this.#fresh(await this.bookings.findById(bookingId));
    this.assertOwner(booking, customerId);
    return booking;
  }

  /** Đơn của người khác được báo như không tồn tại. */
  assertOwner(booking, customerId) {
    if (!booking || booking.customerId !== customerId) throw notFound();
  }

  /** CO3 addPassenger cho cả danh sách, theo thứ tự người lớn, trẻ em, em bé. */
  async savePassengers(customerId, bookingId, list) {
    await this.#editDraft(customerId, bookingId, async (booking, conn) => {
      const paxTypes = paxTypesOf(booking);
      if (!Array.isArray(list) || list.length !== paxTypes.length) {
        throw validationError(`Đơn cần thông tin của đúng ${paxTypes.length} hành khách.`);
      }
      const context = {
        firstFlightDate: booking.segments[0].flightDate,
        lastFlightDate: booking.segments.at(-1).flightDate,
        today: localDate(this.clock(), VIETNAM_OFFSET),
      };
      const checks = list.map((info, i) => checkPassenger(info, { seq: i + 1, paxType: paxTypes[i], ...context }));
      const passengers = checks.map((c) => c.passenger);
      const fields = checks.flatMap((c) => c.errors);
      passengers.forEach((p, i) => {
        if (p.passportNo && passengers.findIndex((x) => x.passportNo === p.passportNo) < i) {
          fields.push({ seq: p.seq, field: 'passportNo', message: 'Số hộ chiếu trùng với hành khách khác trong đơn.' });
        }
      });
      if (fields.length > 0) {
        const onlyPassport = checks.some((c) => c.passportExpiring) && fields.every((f) => f.minExpiry);
        const [first] = fields;
        const who = `${PAX_LABEL[paxTypes[first.seq - 1]]} (hành khách ${first.seq})`;
        throw new AppError(onlyPassport ? 'PASSPORT_EXPIRING' : 'VALIDATION_ERROR', `${who}: ${first.message}`, { fields });
      }
      // Em bé thứ i ngồi cùng người lớn thứ i (QT03).
      const firstInfant = booking.adults + booking.children;
      passengers.forEach((p, i) => { p.infantOfSeq = p.paxType === 'INF' ? i - firstInfant + 1 : null; });
      await this.bookings.savePassengers(booking.id, passengers, conn);

      // Khách sửa thông tin có thể làm ghế đã chọn không còn hợp lệ.
      const updated = await this.bookings.findById(booking.id, conn);
      const invalid = updated.seats.filter((s) =>
        seatRuleViolation(updated.passengers.find((p) => p.id === s.passengerId), s.seatNo));
      for (const s of invalid) await this.bookings.deleteSeat(s.passengerId, s.segmentId, conn);
      await this.recalculate(booking.id, conn);
    });
    return this.bookings.findById(bookingId);
  }

  /** CO3 setContact */
  async setContact(customerId, bookingId, contact) {
    const email = cleanEmail(contact.email);
    const phone = cleanPhone(contact.phone);
    requireValid([
      [isEmail(email), 'email', 'Email liên hệ không đúng định dạng.'],
      [isPhone(phone), 'phone', 'Số điện thoại gồm 9 đến 11 chữ số.'],
    ]);
    await this.#editDraft(customerId, bookingId, (booking, conn) =>
      this.bookings.setContact(booking.id, { email, phone }, this.clock(), conn));
    return this.bookings.findById(bookingId);
  }

  /** CO5 holdBooking */
  async holdBooking(customerId, bookingId) {
    const conflict = await this.#editDraft(customerId, bookingId, async (booking, conn) => {
      const people = booking.adults + booking.children + booking.infants;
      if (booking.passengers.length !== people || !booking.contactEmail) {
        throw validationError('Vui lòng nhập đủ thông tin hành khách và liên hệ trước khi giữ chỗ.');
      }
      await this.bookings.lockCustomer(customerId, conn);
      if ((await this.bookings.countHolding(customerId, this.clock(), conn)) >= HOLD_LIMIT) {
        throw new AppError(
          'HOLD_LIMIT_REACHED',
          `Bạn đang có ${HOLD_LIMIT} đơn giữ chỗ. Hãy thanh toán hoặc chờ một đơn hết hạn rồi thử lại.`,
        );
      }

      const held = [];
      try {
        for (const group of groupByAirline(booking.segments)) {
          const gateway = this.gateways[group.airlineCode];
          held.push({ ...group, gateway, ...(await gateway.hold(holdRequest(booking, group.segments))) });
        }
        for (const h of held) await this.bookings.setPnr(h.segments.map((s) => s.id), h.pnr, conn);
        await this.bookings.setHoldUntil(booking.id, new Date(Math.min(...held.map((h) => h.holdUntil))), conn);
        await changeStatus(this.bookings, booking, STATUS.ON_HOLD, {
          actor: CUSTOMER, action: 'Giữ chỗ', note: `Mã đặt chỗ ${held.map((h) => h.pnr).join(', ')}`, now: this.clock(),
        }, conn);
        return null;
      } catch (error) {
        for (const h of held) await releaseQuietly(h.gateway, h.pnr);
        if (error.code !== 'SEAT_TAKEN') throw error;
        // Bỏ ghế trùng, đơn vẫn "Nháp" để khách chọn lại; lỗi được báo sau khi đã lưu.
        const seats = error.details.seats.map(({ flightNo, date, seatNo }) => ({
          segmentId: booking.segments.find((s) => s.flightNo === flightNo && s.flightDate === date).id, seatNo,
        }));
        for (const { segmentId, seatNo } of seats) {
          const { passengerId } = booking.seats.find((s) => s.segmentId === segmentId && s.seatNo === seatNo);
          await this.bookings.deleteSeat(passengerId, segmentId, conn);
        }
        await this.recalculate(booking.id, conn);
        return new AppError('SEAT_TAKEN', error.message, { seats });
      }
    });
    if (conflict) throw conflict;
    return this.bookings.findById(bookingId);
  }

  /** Tính lại tổng tiền theo ghế hiện có (QT08). */
  async recalculate(bookingId, conn) {
    const booking = await this.bookings.findById(bookingId, conn);
    await this.bookings.setPrice(bookingId, calculatePrice(booking.segments, booking.counts, booking.seats), this.clock(), conn);
  }

  /** Tra cứu bằng mã đơn và email; không cho biết trường nào sai. */
  async lookup(code, email) {
    const booking = await this.bookings.findByCode(cleanText(code).toUpperCase());
    if (!booking || booking.status === STATUS.DRAFT || booking.contactEmail !== cleanEmail(email)) {
      throw new AppError('NOT_FOUND', 'Không tìm thấy đơn khớp với mã đơn và email đã nhập.');
    }
    return this.#fresh(booking);
  }

  async listByCustomer(customerId) {
    const bookings = await Promise.all((await this.bookings.listByCustomer(customerId)).map((b) => this.#fresh(b)));
    return { bookings, holding: bookings.filter((b) => b.status === STATUS.ON_HOLD).length, holdLimit: HOLD_LIMIT };
  }

  /** CO8 requestCancel */
  async requestCancel(code, email, { reason, note }) {
    if (!Object.hasOwn(CANCEL_REASONS, String(reason))) throw validationError('Vui lòng chọn lý do hủy.');
    const { id } = await this.lookup(code, email);
    await this.bookings.tx(async (conn) => {
      const booking = await this.bookings.lockById(id, conn);
      assertStatus(booking, STATUS.TICKETED);
      if (booking.segments[0].departAtUtc <= this.clock()) {
        throw new AppError('INVALID_STATE', 'Chuyến bay đã khởi hành nên không thể yêu cầu hủy.');
      }
      const extra = cleanText(note);
      await changeStatus(this.bookings, booking, STATUS.CANCEL_REQUESTED, {
        actor: CUSTOMER,
        action: 'Yêu cầu hủy vé',
        note: CANCEL_REASONS[reason] + (extra ? `: ${extra}` : ''),
        now: this.clock(),
      }, conn);
    });
    return this.bookings.findById(id);
  }

  /** Chuyển mọi đơn quá hạn giữ chỗ sang "Hết hạn" và trả ghế; xóa đơn nháp bỏ dở quá một ngày. */
  async expireOverdue() {
    let expired = 0;
    for (const id of await this.bookings.listOverdueIds(this.clock())) {
      if (await this.expireIfOverdue(id)) expired++;
    }
    await this.bookings.deleteDraftsBefore(new Date(this.clock().getTime() - DRAFT_LIFETIME_MS));
    return expired;
  }

  async expireIfOverdue(bookingId) {
    const booking = await this.bookings.tx(async (conn) => {
      const locked = await this.bookings.lockById(bookingId, conn);
      if (locked?.status !== STATUS.ON_HOLD || locked.holdUntil > this.clock()) return null;
      await changeStatus(this.bookings, locked, STATUS.EXPIRED, {
        actor: SYSTEM, action: 'Hết hạn giữ chỗ', note: 'Quá hạn chưa thanh toán, ghế được trả lại hãng', now: this.clock(),
      }, conn);
      return locked;
    });
    if (!booking) return false;
    for (const { airlineCode, pnr } of groupByAirline(booking.segments)) await releaseQuietly(this.gateways[airlineCode], pnr);
    return true;
  }

  /** Đơn quá hạn mà bộ quét chưa tới thì cho hết hạn ngay khi đọc. */
  async #fresh(booking) {
    if (booking?.status === STATUS.ON_HOLD && booking.holdUntil <= this.clock()) {
      await this.expireIfOverdue(booking.id);
      return this.bookings.findById(booking.id);
    }
    return booking;
  }

  #editDraft(customerId, bookingId, work) {
    return this.bookings.tx(async (conn) => {
      const booking = await this.bookings.lockById(bookingId, conn);
      this.assertOwner(booking, customerId);
      assertStatus(booking, STATUS.DRAFT);
      return work(booking, conn);
    });
  }
}
