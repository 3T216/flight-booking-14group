import { AppError } from './errors.js';

export const SEAT_ROWS = 18;
export const SEAT_COLUMNS = Object.freeze(['A', 'B', 'C', 'D', 'E', 'F']);
export const EXIT_ROWS = Object.freeze([11, 12]);

/** Loại ghế và giá (QT05). */
export const SEAT_TYPES = Object.freeze({
  FRONT: { id: 'FRONT', name: 'Hàng đầu', rows: '1-3', price: 450_000 },
  FORWARD: { id: 'FORWARD', name: 'Phía trước', rows: '4-8', price: 250_000 },
  EXIT: { id: 'EXIT', name: 'Cạnh lối thoát hiểm', rows: '11-12', price: 400_000 },
  STANDARD: { id: 'STANDARD', name: 'Tiêu chuẩn', rows: '9-10, 13-18', price: 150_000 },
});

export function parseSeatNo(seatNo) {
  const match = /^([1-9]\d?)([A-F])$/.exec(String(seatNo ?? ''));
  const row = match ? Number(match[1]) : 0;
  if (!match || row > SEAT_ROWS) {
    throw new AppError('VALIDATION_ERROR', `Số ghế "${seatNo}" không hợp lệ.`);
  }
  return { row, column: match[2] };
}

export function seatTypeOf(seatNo) {
  const { row } = parseSeatNo(seatNo);
  if (row <= 3) return SEAT_TYPES.FRONT;
  if (row <= 8) return SEAT_TYPES.FORWARD;
  if (EXIT_ROWS.includes(row)) return SEAT_TYPES.EXIT;
  return SEAT_TYPES.STANDARD;
}

export const seatPrice = (seatNo, freeSeat) => (freeSeat ? 0 : seatTypeOf(seatNo).price);

/** Lý do hành khách không được ngồi ghế này, hoặc null nếu được (QT02, QT03). */
export function seatRuleViolation(passenger, seatNo) {
  if (passenger.paxType === 'INF') {
    return 'Em bé dưới 2 tuổi ngồi cùng người lớn, không có ghế riêng.';
  }
  if (EXIT_ROWS.includes(parseSeatNo(seatNo).row)) {
    if (passenger.paxType === 'CHD') {
      return 'Ghế cạnh lối thoát hiểm không dành cho trẻ em. Vui lòng chọn ghế khác.';
    }
    if (passenger.needAssistance) {
      return 'Ghế cạnh lối thoát hiểm không dành cho khách cần hỗ trợ đặc biệt. Vui lòng chọn ghế khác.';
    }
  }
  return null;
}

/** Kiểm tra QT01 (trong một đơn), QT02, QT03 trước khi gán ghế. */
export function assertSeatAllowed(passenger, seatNo, seatsOnSegment) {
  const reason = seatRuleViolation(passenger, seatNo);
  if (reason) throw new AppError('SEAT_RULE_VIOLATION', reason, { seatNo });
  if (seatsOnSegment.some((s) => s.seatNo === seatNo && s.passengerId !== passenger.id)) {
    throw new AppError(
      'SEAT_RULE_VIOLATION',
      `Ghế ${seatNo} đã được chọn cho hành khách khác trong đơn.`,
      { seatNo },
    );
  }
}
