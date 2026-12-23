import { assertTransition } from '../domain/bookingStatus.js';

export const SYSTEM = Object.freeze({ type: 'SYSTEM' });
export const CUSTOMER = Object.freeze({ type: 'CUSTOMER' });

/** Chuyển trạng thái theo máy trạng thái và ghi lịch sử trong cùng giao dịch. */
export async function changeStatus(repo, booking, to, { actor, action, note, now }, conn) {
  assertTransition(booking.status, to);
  await repo.setStatus(booking.id, to, now, conn);
  await repo.addLog(booking.id, { actor, from: booking.status, to, action, note, now }, conn);
  booking.status = to;
}

/** Nhóm các chặng theo hãng: mỗi hãng giữ chỗ bằng một mã đặt chỗ. */
export function groupByAirline(segments) {
  const groups = new Map();
  for (const segment of segments) {
    if (!groups.has(segment.airlineCode)) groups.set(segment.airlineCode, []);
    groups.get(segment.airlineCode).push(segment);
  }
  return [...groups].map(([airlineCode, items]) => ({ airlineCode, segments: items, pnr: items[0].pnr }));
}

/** Yêu cầu giữ chỗ gửi tới một hãng. */
export const holdRequest = (booking, segments) => ({
  segments: segments.map((s) => ({
    flightNo: s.flightNo,
    date: s.flightDate,
    fareClass: s.fareClass,
    seats: booking.seats.filter((a) => a.segmentId === s.id).map((a) => a.seatNo),
  })),
  paxTypes: booking.passengers.map((p) => p.paxType),
});

/** Hủy mã đặt chỗ mà không để lỗi của hãng làm hỏng thao tác; hãng tự trả ghế khi hết hạn. */
export async function releaseQuietly(gateway, pnr) {
  try {
    await gateway.cancel(pnr);
  } catch (error) {
    console.warn(`Không hủy được mã đặt chỗ ${pnr}: ${error.message}`);
  }
}
