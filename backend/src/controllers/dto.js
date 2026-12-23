import { STAFF_ACTIONS, STATUS_LABEL } from '../domain/bookingStatus.js';
import { FARE_CLASSES } from '../domain/fareClasses.js';

const maskPassport = (no) => `${no.slice(0, 2)}${'*'.repeat(Math.max(0, no.length - 4))}${no.slice(-2)}`;

/**
 * Đơn trả về cho giao diện.
 * viewer: 'owner' (khách đã đăng nhập), 'lookup' (tra cứu bằng mã đơn), 'staff'.
 */
export function bookingDto(booking, viewer = 'owner') {
  const isStaff = viewer === 'staff';
  return {
    id: booking.id,
    code: booking.code,
    tripType: booking.tripType,
    adults: booking.adults,
    children: booking.children,
    infants: booking.infants,
    status: booking.status,
    statusLabel: STATUS_LABEL[booking.status],
    holdUntil: booking.holdUntil,
    // Đồng hồ đếm ngược dùng số giây còn lại, không phụ thuộc giờ trên máy khách.
    holdSecondsLeft: booking.status === 'ON_HOLD' ? Math.max(0, Math.ceil((booking.holdUntil - Date.now()) / 1000)) : null,
    contactEmail: booking.contactEmail,
    contactPhone: booking.contactPhone,
    price: { ...booking.priceLines, total: booking.total },
    pendingTotal: booking.pendingTotal,
    createdAt: booking.createdAt,
    updatedAt: booking.updatedAt,
    segments: booking.segments.map(({ departAtUtc, ...s }) => ({ ...s, departAt: departAtUtc, fare: FARE_CLASSES[s.fareClass] })),
    passengers: booking.passengers.map((p) => {
      const pick = (list, key) => Object.fromEntries(list.filter((x) => x.passengerId === p.id).map((x) => [x.segmentId, key ? x[key] : x]));
      return {
        ...p,
        passportNo: viewer === 'lookup' ? maskPassport(p.passportNo) : p.passportNo,
        dob: viewer === 'lookup' ? undefined : p.dob,
        passportExpiry: viewer === 'lookup' ? undefined : p.passportExpiry,
        seats: pick(booking.seats),
        tickets: pick(booking.tickets, 'ticketNo'),
      };
    }),
    payments: booking.payments.map(({ transactionId, ...p }) => (isStaff ? { ...p, transactionId } : p)),
    // Khách chỉ thấy "Đại lý" thay cho tên nhân viên (UC08).
    logs: booking.logs.map(({ staffName, ...log }) => ({
      ...log,
      actor: { CUSTOMER: 'Khách hàng', SYSTEM: 'Hệ thống', STAFF: isStaff ? staffName : 'Đại lý' }[log.actorType],
    })),
    ...(isStaff && { allowedActions: STAFF_ACTIONS[booking.status] ?? [] }),
  };
}
