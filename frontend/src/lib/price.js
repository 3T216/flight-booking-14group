/** Ước tính tổng tiền khi chưa tạo đơn; sau đó dùng số tiền máy chủ trả về (QT08). */
export function estimatePrice(choices, { adults, children, infants }, { fareRatio, tax }) {
  const counts = { ADT: Number(adults), CHD: Number(children), INF: Number(infants) };
  const people = counts.ADT + counts.CHD + counts.INF;
  const lines = { fare: 0, tax: 0, seat: 0, serviceFee: 0 };
  for (const { flight, fare } of choices) {
    for (const [type, count] of Object.entries(counts)) {
      lines.fare += count * Math.round(fare.adultFare * fareRatio[type]);
      lines.tax += count * tax[type];
    }
    lines.serviceFee += people * flight.serviceFee;
  }
  return { ...lines, total: lines.fare + lines.tax + lines.serviceFee };
}
