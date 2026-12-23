/** Tính ngày, giờ bay theo giờ địa phương từng sân bay (NFR08). Ngày là chuỗi YYYY-MM-DD. */
const DAY_MS = 86_400_000;
export const VIETNAM_OFFSET = 7;

export function isValidDate(value) {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const date = new Date(`${value}T00:00:00Z`);
  return !Number.isNaN(date.getTime()) && date.toISOString().slice(0, 10) === value;
}

export const addDays = (date, days) =>
  new Date(Date.parse(`${date}T00:00:00Z`) + days * DAY_MS).toISOString().slice(0, 10);

/** Cộng tháng; 31/08 + 6 tháng thành ngày cuối tháng 2. */
export function addMonths(date, months) {
  const [y, m, d] = date.split('-').map(Number);
  const lastDay = new Date(Date.UTC(y, m - 1 + months + 1, 0)).getUTCDate();
  return new Date(Date.UTC(y, m - 1 + months, Math.min(d, lastDay))).toISOString().slice(0, 10);
}

/** Số tuổi tròn của người sinh ngày dob vào ngày onDate. */
export function ageOn(dob, onDate) {
  const [by, bm, bd] = dob.split('-').map(Number);
  const [y, m, d] = onDate.split('-').map(Number);
  return y - by - (m < bm || (m === bm && d < bd) ? 1 : 0);
}

/** Đổi giờ địa phương sang thời điểm UTC. */
export const localToUtc = (date, time, utcOffset) =>
  new Date(Date.parse(`${date}T${time}:00Z`) - utcOffset * 3_600_000);

/** Ngày hiện tại tại nơi có múi giờ utcOffset. */
export const localDate = (instant, utcOffset) =>
  new Date(instant.getTime() + utcOffset * 3_600_000).toISOString().slice(0, 10);

/** Giờ đến địa phương và số ngày lệch, suy từ giờ đi và thời gian bay. */
export function arrivalOf(date, departTime, durationMin, fromOffset, toOffset) {
  const departAtUtc = localToUtc(date, departTime, fromOffset);
  const arriveAtUtc = new Date(departAtUtc.getTime() + durationMin * 60_000);
  const local = new Date(arriveAtUtc.getTime() + toOffset * 3_600_000).toISOString();
  return {
    departAtUtc,
    arriveAtUtc,
    arriveTime: local.slice(11, 16),
    arriveDayOffset: Math.round(
      (Date.parse(`${local.slice(0, 10)}T00:00:00Z`) - Date.parse(`${date}T00:00:00Z`)) / DAY_MS,
    ),
  };
}
