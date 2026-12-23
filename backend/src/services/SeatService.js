import { assertStatus, STATUS } from '../domain/bookingStatus.js';
import { AppError } from '../domain/errors.js';
import { assertSeatAllowed, SEAT_COLUMNS, SEAT_ROWS, SEAT_TYPES, seatPrice, seatTypeOf } from '../domain/seatRules.js';

export class SeatService {
  constructor({ bookings, bookingService, gateways }) {
    Object.assign(this, { bookings, bookingService, gateways });
  }

  /** Sơ đồ ghế của một chặng, kèm trạng thái và giá từng ghế. */
  async getSeatMap(customerId, segmentId) {
    const bookingId = await this.bookings.findSegmentBookingId(segmentId);
    const booking = await this.bookingService.getOwned(customerId, bookingId ?? 0);
    const segment = booking.segments.find((s) => s.id === segmentId);
    const taken = await this.#takenSeats(segment);
    const seats = [];
    for (let row = 1; row <= SEAT_ROWS; row++) {
      for (const column of SEAT_COLUMNS) {
        const seatNo = `${row}${column}`;
        seats.push({
          seatNo,
          row,
          column,
          type: seatTypeOf(seatNo).id,
          price: seatPrice(seatNo, segment.freeSeat),
          available: !taken.has(seatNo),
        });
      }
    }
    return {
      segmentId,
      flightNo: segment.flightNo,
      aircraft: segment.aircraft,
      freeSeat: segment.freeSeat,
      columns: SEAT_COLUMNS,
      seatTypes: Object.values(SEAT_TYPES),
      seats,
    };
  }

  /** CO4 selectSeat; seatNo = null để bỏ chọn. */
  async selectSeat(customerId, bookingId, { passengerId, segmentId, seatNo }) {
    await this.bookings.tx(async (conn) => {
      const booking = await this.bookings.lockById(bookingId, conn);
      this.bookingService.assertOwner(booking, customerId);
      assertStatus(booking, STATUS.DRAFT);
      const passenger = booking.passengers.find((p) => p.id === passengerId);
      const segment = booking.segments.find((s) => s.id === segmentId);
      if (!passenger || !segment) throw new AppError('NOT_FOUND', 'Không tìm thấy hành khách hoặc chặng bay trong đơn.');

      if (seatNo === null) {
        await this.bookings.deleteSeat(passengerId, segmentId, conn);
      } else {
        assertSeatAllowed(passenger, seatNo, booking.seats.filter((s) => s.segmentId === segmentId));
        if ((await this.#takenSeats(segment)).has(seatNo)) {
          throw new AppError('SEAT_TAKEN', `Ghế ${seatNo} đã có người. Vui lòng chọn ghế khác.`, {
            seats: [{ segmentId, seatNo }],
          });
        }
        await this.bookings.saveSeat({
          passengerId, segmentId, seatNo, seatType: seatTypeOf(seatNo).id, price: seatPrice(seatNo, segment.freeSeat),
        }, conn);
      }
      await this.bookingService.recalculate(bookingId, conn);
    });
    return this.bookings.findById(bookingId);
  }

  async #takenSeats(segment) {
    const { takenSeats } = await this.gateways[segment.airlineCode].getSeatMap(segment.flightNo, segment.flightDate);
    return new Set(takenSeats);
  }
}
