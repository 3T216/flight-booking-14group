/** Quy tắc giá QT08. Mọi số tiền là số nguyên VND. */
export const FARE_RATIO = Object.freeze({ ADT: 1, CHD: 0.75, INF: 0.1 });
export const TAX = Object.freeze({ ADT: 1_250_000, CHD: 1_250_000, INF: 300_000 });
export const DEFAULT_SERVICE_FEE = 100_000;

/** Tổng giá vé (chưa thuế, phí) của mọi khách trên các chặng. */
export function calculateFare(segments, counts) {
  let fare = 0;
  for (const segment of segments) {
    for (const [type, count] of Object.entries(counts)) {
      fare += count * Math.round(segment.adultFare * FARE_RATIO[type]);
    }
  }
  return fare;
}

/**
 * Tổng tiền = giá vé + thuế phí + giá ghế + phí dịch vụ, tính cho từng khách, từng chặng.
 * @param segments [{adultFare, serviceFee}]
 * @param counts {ADT, CHD, INF}
 * @param seats [{price}]
 */
export function calculatePrice(segments, counts, seats = []) {
  const people = counts.ADT + counts.CHD + counts.INF;
  const taxPerSegment = Object.entries(counts).reduce((sum, [type, n]) => sum + n * TAX[type], 0);
  return withTotal({
    fare: calculateFare(segments, counts),
    tax: taxPerSegment * segments.length,
    seat: seats.reduce((sum, s) => sum + s.price, 0),
    serviceFee: segments.reduce((sum, s) => sum + s.serviceFee * people, 0),
  });
}

/** Giữ nguyên các khoản khác, chỉ thay giá vé hãng vừa xác nhận lại (QT07). */
export const replaceFare = (lines, fare) => withTotal({ ...lines, fare });

const withTotal = ({ fare, tax, seat, serviceFee }) => ({
  fare,
  tax,
  seat,
  serviceFee,
  total: fare + tax + seat + serviceFee,
});
