export const vnd = (amount) => `${new Intl.NumberFormat('vi-VN').format(amount)} ₫`;

/** '2027-01-15' thành '15/01/2027'. */
export const formatDate = (date) => date.split('-').reverse().join('/');

const WEEKDAYS = ['Chủ nhật', 'Thứ hai', 'Thứ ba', 'Thứ tư', 'Thứ năm', 'Thứ sáu', 'Thứ bảy'];
export const formatLongDate = (date) => `${WEEKDAYS[new Date(`${date}T00:00:00Z`).getUTCDay()]}, ${formatDate(date)}`;

export const formatDateTime = (iso) =>
  new Intl.DateTimeFormat('vi-VN', { dateStyle: 'short', timeStyle: 'short' }).format(new Date(iso));

export function formatDuration(minutes) {
  const hours = Math.floor(minutes / 60);
  const rest = minutes % 60;
  return [hours && `${hours} giờ`, rest && `${rest} phút`].filter(Boolean).join(' ');
}

export const formatCountdown = (seconds) =>
  `${String(Math.floor(seconds / 60)).padStart(2, '0')}:${String(seconds % 60).padStart(2, '0')}`;

export const paxSummary = ({ adults, children, infants }) =>
  [[adults, 'người lớn'], [children, 'trẻ em'], [infants, 'em bé']]
    .filter(([n]) => Number(n) > 0).map(([n, label]) => `${n} ${label}`).join(', ');

export const PAX_LABEL = { ADT: 'Người lớn', CHD: 'Trẻ em', INF: 'Em bé' };

/** Ngày theo giờ máy khách, lệch n ngày so với hôm nay. */
export function dateFromToday(days) {
  const date = new Date();
  date.setDate(date.getDate() + days);
  return [date.getFullYear(), date.getMonth() + 1, date.getDate()].map((n) => String(n).padStart(2, '0')).join('-');
}
