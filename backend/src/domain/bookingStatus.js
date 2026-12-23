import { AppError } from './errors.js';

export const STATUS = Object.freeze({
  DRAFT: 'DRAFT',
  ON_HOLD: 'ON_HOLD',
  PAID: 'PAID',
  TICKETED: 'TICKETED',
  NEEDS_ACTION: 'NEEDS_ACTION',
  CANCEL_REQUESTED: 'CANCEL_REQUESTED',
  CANCELLED: 'CANCELLED',
  EXPIRED: 'EXPIRED',
});

export const STATUS_LABEL = Object.freeze({
  DRAFT: 'Nháp',
  ON_HOLD: 'Đang giữ chỗ',
  PAID: 'Đã thanh toán',
  TICKETED: 'Đã xuất vé',
  NEEDS_ACTION: 'Cần xử lý',
  CANCEL_REQUESTED: 'Yêu cầu hủy',
  CANCELLED: 'Đã hủy',
  EXPIRED: 'Hết hạn',
});

/** Máy trạng thái của Đơn đặt vé (Hình 4.10). */
const TRANSITIONS = {
  DRAFT: ['ON_HOLD'],
  ON_HOLD: ['PAID', 'EXPIRED'],
  PAID: ['TICKETED', 'NEEDS_ACTION'],
  NEEDS_ACTION: ['TICKETED', 'CANCELLED'],
  TICKETED: ['CANCEL_REQUESTED'],
  CANCEL_REQUESTED: ['TICKETED', 'CANCELLED'],
  CANCELLED: [],
  EXPIRED: [],
};

export const canTransition = (from, to) => TRANSITIONS[from]?.includes(to) ?? false;

export function assertTransition(from, to) {
  if (!canTransition(from, to)) {
    throw new AppError(
      'INVALID_STATE',
      `Đơn đang ở trạng thái "${STATUS_LABEL[from]}", không thể chuyển sang "${STATUS_LABEL[to]}".`,
      { status: from },
    );
  }
}

export function assertStatus(booking, ...allowed) {
  if (!allowed.includes(booking.status)) {
    throw new AppError(
      'INVALID_STATE',
      `Thao tác không hợp lệ: đơn đang ở trạng thái "${STATUS_LABEL[booking.status]}".`,
      { status: booking.status },
    );
  }
}

/** Thao tác của nhân viên được phép theo từng trạng thái (UC11). */
export const STAFF_ACTIONS = Object.freeze({
  ON_HOLD: ['remind'],
  PAID: ['issue'],
  NEEDS_ACTION: ['rebook', 'refund'],
  CANCEL_REQUESTED: ['confirm-cancel', 'reject-cancel'],
});
