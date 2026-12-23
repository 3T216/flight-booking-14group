import { randomInt } from 'node:crypto';
import { AppError } from '../../domain/errors.js';
import { localToUtc } from '../../domain/flightTime.js';
import { calculateFare } from '../../domain/priceCalculator.js';
import { AirlineGateway } from '../AirlineGateway.js';

const HOLD_MINUTES = 15;
const SHORT_HOLD_SECONDS = 20;
const PRICE_INCREASE = 300_000;
const FARE_FACTOR = { SAVER: 1, FLEX: 1.35, BUSINESS: 2.9 };
const PNR_CHARS = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';

const newPnr = () => Array.from({ length: 6 }, () => PNR_CHARS[randomInt(PNR_CHARS.length)]).join('');
const fareOf = (flight, fareClass) => Math.round((flight.base_fare * FARE_FACTOR[fareClass]) / 1000) * 1000;
const occupying = (paxTypes) => paxTypes.filter((t) => t !== 'INF').length;

/** Hệ thống giả lập của một hãng, lưu trạng thái trong các bảng sim_*. */
export class SimulatedAirlineAdapter extends AirlineGateway {
  constructor({ code, ticketPrefix, db, switches, clock }) {
    super();
    Object.assign(this, { code, ticketPrefix, db, switches, clock });
  }

  /** Điểm nối cho lớp con mô phỏng sự cố trước mỗi lần gọi. */
  async beforeCall() {}

  async search({ from, to, date }) {
    await this.beforeCall();
    const flights = await this.db.query(
      'SELECT * FROM sim_flight WHERE airline_code = ? AND from_iata = ? AND to_iata = ?',
      [this.code, from, to],
    );
    const open = flights.filter((f) => localToUtc(date, f.depart_time, f.from_offset) > this.clock());
    if (open.length === 0) return [];
    const holds = await this.#activeHolds();
    return open.map((f) => ({
      flightNo: f.flight_no,
      aircraft: f.aircraft,
      from: f.from_iata,
      to: f.to_iata,
      date,
      departTime: f.depart_time,
      durationMin: f.duration_min,
      fares: Object.keys(FARE_FACTOR).map((fareClass) => ({
        fareClass,
        adultFare: fareOf(f, fareClass),
        seatsLeft: this.#seatsLeft(f, date, fareClass, holds),
      })),
    }));
  }

  async getSeatMap(flightNo, date) {
    await this.beforeCall();
    return { takenSeats: [...(await this.#takenSeats(await this.#flight(flightNo), date))] };
  }

  async hold({ segments, paxTypes }) {
    await this.beforeCall();
    const wanted = segments.flatMap((s) => s.seats.map((seatNo) => ({ flightNo: s.flightNo, date: s.date, seatNo })));
    if (wanted.length > 0 && (await this.switches.consume('SEAT_TAKEN'))) {
      const { flightNo, date, seatNo } = wanted[0];
      await this.db.query('INSERT IGNORE INTO sim_seat (flight_no, flight_date, seat_no) VALUES (?, ?, ?)', [
        flightNo, date, seatNo,
      ]);
    }
    const now = this.clock();
    const holdMs = (await this.switches.isOn('SHORT_HOLD')) ? SHORT_HOLD_SECONDS * 1000 : HOLD_MINUTES * 60_000;
    const holdUntil = new Date(Math.floor((now.getTime() + holdMs) / 1000) * 1000);

    return this.db.tx(async (conn) => {
      // Khóa các chuyến theo thứ tự cố định để hai yêu cầu cùng lúc không giữ trùng ghế.
      const numbers = segments.map((s) => s.flightNo).sort();
      const rows = await this.db.query(
        'SELECT * FROM sim_flight WHERE flight_no IN (?) ORDER BY flight_no FOR UPDATE', [numbers], conn,
      );
      const flights = Object.fromEntries(rows.map((f) => [f.flight_no, f]));
      const holds = await this.#activeHolds(conn);
      const conflicts = [];
      let fareTotal = 0;
      for (const s of segments) {
        const flight = flights[s.flightNo];
        const closed = !flight || localToUtc(s.date, flight.depart_time, flight.from_offset) <= now;
        if (closed || this.#seatsLeft(flight, s.date, s.fareClass, holds) < occupying(paxTypes)) {
          throw new AppError('FARE_SOLD_OUT', `Chuyến ${s.flightNo} đã hết chỗ ở hạng giá này. Vui lòng chọn chuyến khác.`);
        }
        await this.db.query(
          `DELETE s FROM sim_seat s JOIN sim_hold h ON h.pnr = s.pnr
           WHERE s.flight_no = ? AND s.flight_date = ? AND h.status = 'HELD' AND h.hold_until <= ?`,
          [s.flightNo, s.date, now],
          conn,
        );
        const taken = await this.#takenSeats(flight, s.date, conn);
        conflicts.push(...s.seats.filter((x) => taken.has(x)).map((seatNo) => ({ flightNo: s.flightNo, date: s.date, seatNo })));
        fareTotal += calculateFare([{ adultFare: fareOf(flight, s.fareClass) }], {
          ADT: paxTypes.filter((t) => t === 'ADT').length,
          CHD: paxTypes.filter((t) => t === 'CHD').length,
          INF: paxTypes.filter((t) => t === 'INF').length,
        });
      }
      if (conflicts.length > 0) {
        throw new AppError(
          'SEAT_TAKEN',
          `Ghế ${conflicts.map((c) => c.seatNo).join(', ')} vừa có người giữ. Vui lòng chọn ghế khác.`,
          { seats: conflicts },
        );
      }
      const pnr = newPnr();
      await this.db.query(
        'INSERT INTO sim_hold (pnr, airline_code, status, hold_until, fare_total, segments) VALUES (?)',
        [[pnr, this.code, 'HELD', holdUntil, fareTotal, JSON.stringify(segments.map((s) => ({ ...s, paxTypes })))]],
        conn,
      );
      if (wanted.length > 0) {
        await this.db.query('INSERT INTO sim_seat (flight_no, flight_date, seat_no, pnr) VALUES ?', [
          wanted.map((w) => [w.flightNo, w.date, w.seatNo, pnr]),
        ], conn);
      }
      return { pnr, holdUntil };
    });
  }

  async reprice(pnr) {
    await this.beforeCall();
    await this.#liveHold(pnr);
    if (await this.switches.consume('PRICE_CHANGED')) {
      await this.db.query('UPDATE sim_hold SET fare_total = fare_total + ? WHERE pnr = ?', [PRICE_INCREASE, pnr]);
    }
    return { fareTotal: (await this.#liveHold(pnr)).fare_total };
  }

  async issue(pnr) {
    await this.beforeCall();
    if (await this.switches.consume('ISSUE_FAILED')) {
      throw new AppError('ISSUE_FAILED', 'Hãng báo lỗi khi xuất vé.');
    }
    const hold = await this.#liveHold(pnr);
    await this.db.query("UPDATE sim_hold SET status = 'ISSUED' WHERE pnr = ?", [pnr]);
    return hold.segments.flatMap((s) =>
      s.paxTypes.map((_, i) => ({
        flightNo: s.flightNo,
        date: s.date,
        paxSeq: i + 1,
        ticketNo: `${this.ticketPrefix}-${String(randomInt(1e10)).padStart(10, '0')}`,
      })),
    );
  }

  async cancel(pnr) {
    await this.beforeCall();
    await this.db.tx(async (conn) => {
      await this.db.query("UPDATE sim_hold SET status = 'CANCELLED' WHERE pnr = ?", [pnr], conn);
      await this.db.query('DELETE FROM sim_seat WHERE pnr = ?', [pnr], conn);
    });
  }

  async #flight(flightNo) {
    const [flight] = await this.db.query('SELECT * FROM sim_flight WHERE flight_no = ?', [flightNo]);
    if (!flight) throw new AppError('NOT_FOUND', `Không tìm thấy chuyến ${flightNo}.`);
    return flight;
  }

  async #liveHold(pnr) {
    const [hold] = await this.db.query('SELECT * FROM sim_hold WHERE pnr = ?', [pnr]);
    if (!hold || hold.status !== 'HELD' || hold.hold_until <= this.clock()) {
      throw new AppError('ISSUE_FAILED', `Mã đặt chỗ ${pnr} không còn hiệu lực tại hãng.`);
    }
    return hold;
  }

  #activeHolds(conn) {
    return this.db.query(
      "SELECT segments FROM sim_hold WHERE airline_code = ? AND (status = 'ISSUED' OR (status = 'HELD' AND hold_until > ?))",
      [this.code, this.clock()],
      conn,
    );
  }

  #seatsLeft(flight, date, fareClass, holds) {
    const used = holds
      .flatMap((h) => h.segments)
      .filter((s) => s.flightNo === flight.flight_no && s.date === date && s.fareClass === fareClass)
      .reduce((sum, s) => sum + occupying(s.paxTypes), 0);
    return Math.max(0, flight.quota[fareClass] - used);
  }

  /** Ghế đã bán, đang giữ hoặc khóa sẵn; ghế của mã đặt chỗ quá hạn coi như trống. */
  async #takenSeats(flight, date, conn) {
    const rows = await this.db.query(
      `SELECT s.seat_no FROM sim_seat s LEFT JOIN sim_hold h ON h.pnr = s.pnr
       WHERE s.flight_no = ? AND s.flight_date = ?
         AND (h.pnr IS NULL OR h.status <> 'HELD' OR h.hold_until > ?)`,
      [flight.flight_no, date, this.clock()],
      conn,
    );
    return new Set([...flight.blocked_seats, ...rows.map((r) => r.seat_no)]);
  }
}
