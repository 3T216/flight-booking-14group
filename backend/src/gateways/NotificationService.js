import { STATUS_LABEL } from '../domain/bookingStatus.js';
import { FARE_CLASSES } from '../domain/fareClasses.js';

const vnd = (amount) => `${amount.toLocaleString('vi-VN')} ₫`;
const day = (date) => date.split('-').reverse().join('/');

/** Soạn email; lớp con chỉ cần cài đặt deliver() để gửi đi. */
export class NotificationService {
  async deliver(_recipient, _subject, _body) { throw new Error('Chưa cài đặt'); }

  sendETicket(email, booking) {
    const lines = booking.segments.map((s) => {
      const people = booking.passengers.map((p) => {
        const ticket = booking.tickets.find((t) => t.passengerId === p.id && t.segmentId === s.id);
        const seat = booking.seats.find((a) => a.passengerId === p.id && a.segmentId === s.id);
        return `  ${p.lastName} ${p.firstName}: số vé ${ticket?.ticketNo ?? '-'}, ghế ${seat?.seatNo ?? 'xếp khi làm thủ tục'}`;
      });
      return [
        `${s.flightNo} ${s.fromIata} - ${s.toIata}, ${day(s.flightDate)} ${s.departTime}, ${FARE_CLASSES[s.fareClass].name}, mã đặt chỗ ${s.pnr}`,
        ...people,
      ].join('\n');
    });
    return this.deliver(
      email,
      `Vé điện tử, đơn ${booking.code}`,
      `Đơn ${booking.code} đã được xuất vé. Giờ bay là giờ địa phương.\n\n${lines.join('\n\n')}\n\nTổng tiền: ${vnd(booking.total)}`,
    );
  }

  sendPaymentReminder(email, booking) {
    return this.deliver(
      email,
      `Nhắc thanh toán đơn ${booking.code}`,
      `Đơn ${booking.code} đang được giữ chỗ và sắp hết hạn. Số tiền cần thanh toán: ${vnd(booking.total)}. Mở mục Đơn của tôi để tiếp tục.`,
    );
  }

  sendCancelResult(email, booking, accepted) {
    return this.deliver(
      email,
      accepted ? `Đơn ${booking.code} đã được hủy` : `Yêu cầu hủy đơn ${booking.code} không được thực hiện`,
      accepted
        ? `Đơn ${booking.code} đã hủy. Tiền được hoàn theo điều kiện hạng giá hoặc hoàn đủ nếu hãng không xuất được vé.`
        : `Đơn ${booking.code} vẫn có hiệu lực, trạng thái "${STATUS_LABEL.TICKETED}". Số vé không thay đổi.`,
    );
  }
}
