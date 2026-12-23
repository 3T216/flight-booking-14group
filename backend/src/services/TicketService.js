import { assertStatus, STATUS } from '../domain/bookingStatus.js';
import { AppError } from '../domain/errors.js';
import { changeStatus, groupByAirline, holdRequest, releaseQuietly } from './bookingWorkflow.js';

export class TicketService {
  constructor({ bookings, gateways, notifications, clock }) {
    Object.assign(this, { bookings, gateways, notifications, clock });
  }

  /** CO7 issueTicket: hãng lỗi thì đơn chuyển "Cần xử lý", không tự hoàn tiền (NFR07). */
  async issueTicket(bookingId, actor) {
    await this.bookings.tx(async (conn) => {
      const booking = await this.bookings.lockById(bookingId, conn);
      assertStatus(booking, STATUS.PAID);
      const reason = await this.#issueMissing(booking, conn);
      await changeStatus(this.bookings, booking, reason ? STATUS.NEEDS_ACTION : STATUS.TICKETED, {
        actor, action: reason ? 'Xuất vé thất bại' : 'Xuất vé', note: reason, now: this.clock(),
      }, conn);
    });
    return this.#finish(bookingId);
  }

  /** Giữ chỗ lại bằng mã mới rồi xuất vé; khách không trả thêm tiền. */
  async rebookAndIssue(bookingId, actor, note) {
    const reason = await this.bookings.tx(async (conn) => {
      const booking = await this.bookings.lockById(bookingId, conn);
      assertStatus(booking, STATUS.NEEDS_ACTION);
      const problem = (await this.#rebookMissing(booking, conn)) ?? (await this.#issueMissing(booking, conn));
      const now = this.clock();
      if (problem) {
        await this.bookings.addLog(booking.id, { actor, action: 'Đặt lại không thành công', note: problem, now }, conn);
        return problem;
      }
      const pnrs = groupByAirline(booking.segments).map((g) => g.pnr).join(', ');
      await changeStatus(this.bookings, booking, STATUS.TICKETED, {
        actor, action: 'Đặt lại và xuất vé', note: [`Mã đặt chỗ ${pnrs}`, note].filter(Boolean).join('. '), now,
      }, conn);
      return null;
    });
    if (reason) throw new AppError('ISSUE_FAILED', `Chưa đặt lại được: ${reason}`);
    return this.#finish(bookingId);
  }

  #missingGroups(booking) {
    return groupByAirline(booking.segments.filter((s) => !booking.tickets.some((t) => t.segmentId === s.id)));
  }

  async #rebookMissing(booking, conn) {
    for (const group of this.#missingGroups(booking)) {
      const gateway = this.gateways[group.airlineCode];
      await releaseQuietly(gateway, group.pnr);
      try {
        const { pnr } = await gateway.hold(holdRequest(booking, group.segments));
        await this.bookings.setPnr(group.segments.map((s) => s.id), pnr, conn);
        for (const s of group.segments) s.pnr = pnr;
      } catch (error) {
        if (!(error instanceof AppError)) throw error;
        return error.message;
      }
    }
    return null;
  }

  /** Xuất vé cho từng mã đặt chỗ chưa có vé. @returns lý do lỗi hoặc null. */
  async #issueMissing(booking, conn) {
    let reason = null;
    for (const group of this.#missingGroups(booking)) {
      try {
        const issued = await this.gateways[group.airlineCode].issue(group.pnr);
        await this.bookings.addTickets(issued.map((t) => ({
          ticketNo: t.ticketNo,
          passengerId: booking.passengers.find((p) => p.seq === t.paxSeq).id,
          segmentId: group.segments.find((s) => s.flightNo === t.flightNo && s.flightDate === t.date).id,
        })), this.clock(), conn);
      } catch (error) {
        if (!(error instanceof AppError)) throw error;
        reason = `${group.segments.map((s) => s.flightNo).join(', ')}: ${error.message}`;
      }
    }
    return reason;
  }

  /** Email lỗi thì vé vẫn có hiệu lực (UC07, 4a). */
  async #finish(bookingId) {
    const booking = await this.bookings.findById(bookingId);
    if (booking.status === STATUS.TICKETED) {
      try {
        await this.notifications.sendETicket(booking.contactEmail, booking);
      } catch (error) {
        console.warn(`Không gửi được email vé của đơn ${booking.code}: ${error.message}`);
      }
    }
    return booking;
  }
}
