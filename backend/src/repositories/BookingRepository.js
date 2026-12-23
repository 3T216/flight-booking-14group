import { localDate, VIETNAM_OFFSET } from '../domain/flightTime.js';

const toBooking = (r) => r && {
  id: r.id,
  code: r.code,
  customerId: r.customer_id,
  tripType: r.trip_type,
  adults: r.adults,
  children: r.children,
  infants: r.infants,
  counts: { ADT: r.adults, CHD: r.children, INF: r.infants },
  status: r.status,
  holdUntil: r.hold_until,
  contactEmail: r.contact_email,
  contactPhone: r.contact_phone,
  total: r.total,
  priceLines: r.price_lines,
  pendingTotal: r.pending_total,
  pendingPriceLines: r.pending_price_lines,
  createdAt: r.created_at,
  updatedAt: r.updated_at,
};

const toSegment = (r) => ({
  id: r.id,
  seq: r.seq,
  direction: r.direction,
  airlineCode: r.airline_code,
  pnr: r.pnr,
  flightNo: r.flight_no,
  aircraft: r.aircraft,
  fromIata: r.from_iata,
  toIata: r.to_iata,
  flightDate: r.flight_date,
  departTime: r.depart_time,
  arriveTime: r.arrive_time,
  arriveDayOffset: r.arrive_day_offset,
  durationMin: r.duration_min,
  departAtUtc: r.depart_at_utc,
  fareClass: r.fare_class,
  adultFare: r.adult_fare,
  serviceFee: r.service_fee,
  freeSeat: Boolean(r.free_seat),
});

const toPassenger = (r) => ({
  id: r.id,
  seq: r.seq,
  paxType: r.pax_type,
  lastName: r.last_name,
  firstName: r.first_name,
  gender: r.gender,
  dob: r.dob,
  nationality: r.nationality,
  passportNo: r.passport_no,
  passportExpiry: r.passport_expiry,
  infantOfSeq: r.infant_of_seq,
  needAssistance: Boolean(r.need_assistance),
});

/** Truy cập đơn đặt vé cùng chặng bay, hành khách, ghế, thanh toán, vé và lịch sử. */
export class BookingRepository {
  constructor(db) {
    this.db = db;
  }

  tx(work) {
    return this.db.tx(work);
  }

  async insertDraft({ customerId, tripType, adults, children, infants, price, segments, now }, conn) {
    const { total, ...lines } = price;
    const { insertId } = await this.db.query(
      `INSERT INTO booking (customer_id, trip_type, adults, children, infants, status, total, price_lines, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?, 'DRAFT', ?, ?, ?, ?)`,
      [customerId, tripType, adults, children, infants, total, JSON.stringify(lines), now, now],
      conn,
    );
    const [yy, mm, dd] = localDate(now, VIETNAM_OFFSET).slice(2).split('-');
    const code = `DL-${segments[0].airlineCode}-${yy}${dd}${mm}-${String(insertId).padStart(5, '0')}`;
    await this.db.query('UPDATE booking SET code = ? WHERE id = ?', [code, insertId], conn);
    await this.db.query(
      `INSERT INTO booking_segment (booking_id, seq, direction, airline_code, flight_no, aircraft, from_iata, to_iata,
         flight_date, depart_time, arrive_time, arrive_day_offset, duration_min, depart_at_utc, fare_class, adult_fare,
         service_fee, free_seat) VALUES ?`,
      [segments.map((s, i) => [
        insertId, i + 1, i === 0 ? 'OUTBOUND' : 'INBOUND', s.airlineCode, s.flightNo, s.aircraft, s.from, s.to,
        s.date, s.departTime, s.arriveTime, s.arriveDayOffset, s.durationMin, s.departAtUtc, s.fareClass, s.adultFare,
        s.serviceFee, s.freeSeat,
      ])],
      conn,
    );
    return insertId;
  }

  async findById(id, conn) {
    return this.#load('b.id = ?', [id], conn);
  }

  async findByCode(code, conn) {
    return this.#load('b.code = ?', [code], conn);
  }

  /** Khóa dòng booking trong giao dịch rồi mới đọc các bảng con. */
  async lockById(id, conn) {
    const [row] = await this.db.query('SELECT id FROM booking WHERE id = ? FOR UPDATE', [id], conn);
    return row && this.findById(id, conn);
  }

  async lockByCode(code, conn) {
    const [row] = await this.db.query('SELECT id FROM booking WHERE code = ? FOR UPDATE', [code], conn);
    return row && this.findById(row.id, conn);
  }

  async findSegmentBookingId(segmentId) {
    const [row] = await this.db.query('SELECT booking_id FROM booking_segment WHERE id = ?', [segmentId]);
    return row?.booking_id;
  }

  async listByCustomer(customerId) {
    const rows = await this.db.query(
      "SELECT id FROM booking WHERE customer_id = ? AND status <> 'DRAFT' ORDER BY id DESC LIMIT 100", [customerId],
    );
    return Promise.all(rows.map((r) => this.findById(r.id)));
  }

  /** Khóa tài khoản khách để hai yêu cầu giữ chỗ cùng lúc không vượt hạn mức (QT10). */
  async lockCustomer(customerId, conn) {
    await this.db.query('SELECT id FROM customer_account WHERE id = ? FOR UPDATE', [customerId], conn);
  }

  async countHolding(customerId, now, conn) {
    const [{ n }] = await this.db.query(
      "SELECT COUNT(*) AS n FROM booking WHERE customer_id = ? AND status = 'ON_HOLD' AND hold_until > ?",
      [customerId, now], conn,
    );
    return n;
  }

  async listOverdueIds(now) {
    const rows = await this.db.query("SELECT id FROM booking WHERE status = 'ON_HOLD' AND hold_until <= ?", [now]);
    return rows.map((r) => r.id);
  }

  async deleteDraftsBefore(time) {
    const result = await this.db.query("DELETE FROM booking WHERE status = 'DRAFT' AND updated_at < ?", [time]);
    return result.affectedRows;
  }

  /** Danh sách cho trang quản trị; đơn nháp chưa giữ chỗ không hiện. */
  async page({ status, q, page, pageSize }) {
    const where = ["b.status <> 'DRAFT'"];
    const params = [];
    if (q) {
      const like = `%${q.replace(/[\\%_]/g, '\\$&')}%`;
      where.push(`(b.code LIKE ? OR b.contact_email LIKE ? OR b.contact_phone LIKE ?
        OR EXISTS (SELECT 1 FROM booking_segment s WHERE s.booking_id = b.id AND s.pnr LIKE ?)
        OR EXISTS (SELECT 1 FROM passenger p WHERE p.booking_id = b.id AND CONCAT(p.last_name, ' ', p.first_name) LIKE ?))`);
      params.push(like, like, like, like, like);
    }
    const counts = await this.db.query(
      `SELECT b.status, COUNT(*) AS n FROM booking b WHERE ${where.join(' AND ')} GROUP BY b.status`, params,
    );
    if (status) {
      where.push('b.status = ?');
      params.push(status);
    }
    const rows = await this.db.query(
      `SELECT b.id FROM booking b WHERE ${where.join(' AND ')} ORDER BY b.updated_at DESC, b.id DESC LIMIT ? OFFSET ?`,
      [...params, pageSize, (page - 1) * pageSize],
    );
    const countByStatus = Object.fromEntries(counts.map((c) => [c.status, c.n]));
    return {
      items: await Promise.all(rows.map((r) => this.findById(r.id))),
      countByStatus,
      total: status ? countByStatus[status] ?? 0 : counts.reduce((sum, c) => sum + c.n, 0),
    };
  }

  /** Cập nhật theo id hành khách trong đơn để giữ lại ghế đã chọn khi khách quay lại sửa. */
  async savePassengers(bookingId, passengers, conn) {
    // VALUES() thay cho bí danh "AS new" để chạy được trên cả MySQL và TiDB.
    for (const p of passengers) {
      await this.db.query(
        `INSERT INTO passenger (booking_id, seq, pax_type, last_name, first_name, gender, dob, nationality,
           passport_no, passport_expiry, infant_of_seq, need_assistance)
         VALUES (?) ON DUPLICATE KEY UPDATE last_name = VALUES(last_name), first_name = VALUES(first_name),
           gender = VALUES(gender), dob = VALUES(dob), nationality = VALUES(nationality),
           passport_no = VALUES(passport_no), passport_expiry = VALUES(passport_expiry),
           infant_of_seq = VALUES(infant_of_seq), need_assistance = VALUES(need_assistance)`,
        [[bookingId, p.seq, p.paxType, p.lastName, p.firstName, p.gender, p.dob, p.nationality, p.passportNo,
          p.passportExpiry, p.infantOfSeq, p.needAssistance]],
        conn,
      );
    }
  }

  async saveSeat({ passengerId, segmentId, seatNo, seatType, price }, conn) {
    await this.deleteSeat(passengerId, segmentId, conn);
    await this.db.query(
      'INSERT INTO seat_assignment (passenger_id, segment_id, seat_no, seat_type, price) VALUES (?, ?, ?, ?, ?)',
      [passengerId, segmentId, seatNo, seatType, price], conn,
    );
  }

  async deleteSeat(passengerId, segmentId, conn) {
    await this.db.query('DELETE FROM seat_assignment WHERE passenger_id = ? AND segment_id = ?', [passengerId, segmentId], conn);
  }

  async setPnr(segmentIds, pnr, conn) {
    await this.db.query('UPDATE booking_segment SET pnr = ? WHERE id IN (?)', [pnr, segmentIds], conn);
  }

  async setPrice(bookingId, { total, ...lines }, now, conn) {
    await this.db.query(
      `UPDATE booking SET total = ?, price_lines = ?, pending_total = NULL, pending_price_lines = NULL, updated_at = ?
       WHERE id = ?`,
      [total, JSON.stringify(lines), now, bookingId], conn,
    );
  }

  async setPendingPrice(bookingId, { total, ...lines }, now, conn) {
    await this.db.query('UPDATE booking SET pending_total = ?, pending_price_lines = ?, updated_at = ? WHERE id = ?', [
      total, JSON.stringify(lines), now, bookingId,
    ], conn);
  }

  async setContact(bookingId, { email, phone }, now, conn) {
    await this.db.query('UPDATE booking SET contact_email = ?, contact_phone = ?, updated_at = ? WHERE id = ?', [
      email, phone, now, bookingId,
    ], conn);
  }

  async setStatus(bookingId, status, now, conn) {
    await this.db.query('UPDATE booking SET status = ?, updated_at = ? WHERE id = ?', [status, now, bookingId], conn);
  }

  async setHoldUntil(bookingId, holdUntil, conn) {
    await this.db.query('UPDATE booking SET hold_until = ? WHERE id = ?', [holdUntil, bookingId], conn);
  }

  async addPayment(bookingId, { transactionId, type, amount, method, status, note = null, paidAt }, conn) {
    await this.db.query(
      'INSERT INTO payment (booking_id, transaction_id, type, amount, method, status, note, paid_at) VALUES (?)',
      [[bookingId, transactionId, type, amount, method, status, note, paidAt]], conn,
    );
  }

  async addTickets(tickets, issuedAt, conn) {
    await this.db.query('INSERT INTO ticket (passenger_id, segment_id, ticket_no, issued_at) VALUES ?', [
      tickets.map((t) => [t.passengerId, t.segmentId, t.ticketNo, issuedAt]),
    ], conn);
  }

  async addLog(bookingId, { actor, from = null, to = null, action, note = null, now }, conn) {
    await this.db.query(
      `INSERT INTO booking_log (booking_id, staff_id, actor_type, from_status, to_status, action, note, created_at)
       VALUES (?)`,
      [[bookingId, actor.staffId ?? null, actor.type, from, to, action, note?.slice(0, 500) ?? null, now]], conn,
    );
  }

  async #load(condition, params, conn) {
    const [row] = await this.db.query(`SELECT b.* FROM booking b WHERE ${condition}`, params, conn);
    const booking = toBooking(row);
    if (!booking) return null;
    const id = [booking.id];
    const segments = await this.db.query('SELECT * FROM booking_segment WHERE booking_id = ? ORDER BY seq', id, conn);
    const passengers = await this.db.query('SELECT * FROM passenger WHERE booking_id = ? ORDER BY seq', id, conn);
    const seats = await this.db.query(
      `SELECT a.passenger_id AS passengerId, a.segment_id AS segmentId, a.seat_no AS seatNo, a.seat_type AS seatType, a.price
       FROM seat_assignment a JOIN booking_segment s ON s.id = a.segment_id WHERE s.booking_id = ? ORDER BY a.id`, id, conn);
    const tickets = await this.db.query(
      `SELECT t.passenger_id AS passengerId, t.segment_id AS segmentId, t.ticket_no AS ticketNo, t.issued_at AS issuedAt
       FROM ticket t JOIN booking_segment s ON s.id = t.segment_id WHERE s.booking_id = ? ORDER BY t.id`, id, conn);
    const payments = await this.db.query(
      `SELECT id, transaction_id AS transactionId, type, amount, method, status, note, paid_at AS paidAt
       FROM payment WHERE booking_id = ? ORDER BY id`, id, conn);
    const logs = await this.db.query(
      `SELECT l.id, l.actor_type AS actorType, a.full_name AS staffName, l.from_status AS fromStatus,
         l.to_status AS toStatus, l.action, l.note, l.created_at AS createdAt
       FROM booking_log l LEFT JOIN staff_account a ON a.id = l.staff_id WHERE l.booking_id = ? ORDER BY l.id`, id, conn);
    return {
      ...booking,
      segments: segments.map(toSegment),
      passengers: passengers.map(toPassenger),
      seats,
      tickets,
      payments,
      logs,
    };
  }
}
