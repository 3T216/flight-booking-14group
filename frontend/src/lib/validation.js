/** Kiểm tra nhanh trên trình duyệt; máy chủ kiểm tra lại toàn bộ. */
export const normalizeName = (value) =>
  value.normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[đĐ]/g, 'D').toUpperCase();

export function addMonths(date, months) {
  const [y, m, d] = date.split('-').map(Number);
  const lastDay = new Date(Date.UTC(y, m + months, 0)).getUTCDate();
  return new Date(Date.UTC(y, m - 1 + months, Math.min(d, lastDay))).toISOString().slice(0, 10);
}

/** Giới hạn ngày sinh theo loại khách, tính đến ngày bay cuối. */
export function dobRange(paxType, lastFlightDate, today) {
  const dayAfter = (date) => new Date(Date.parse(`${date}T00:00:00Z`) + 86_400_000).toISOString().slice(0, 10);
  if (paxType === 'ADT') return { min: '1900-01-01', max: addMonths(lastFlightDate, -12 * 12) };
  if (paxType === 'CHD') {
    return { min: dayAfter(addMonths(lastFlightDate, -12 * 12)), max: addMonths(lastFlightDate, -2 * 12) };
  }
  return { min: dayAfter(addMonths(lastFlightDate, -2 * 12)), max: today };
}

const REQUIRED = {
  lastName: 'Vui lòng nhập họ.',
  firstName: 'Vui lòng nhập tên đệm và tên.',
  gender: 'Vui lòng chọn giới tính.',
  dob: 'Vui lòng nhập ngày sinh.',
  nationality: 'Vui lòng chọn quốc tịch.',
  passportNo: 'Vui lòng nhập số hộ chiếu.',
  passportExpiry: 'Vui lòng nhập ngày hết hạn hộ chiếu.',
};

const DOB_RULE = {
  ADT: 'Người lớn phải từ 12 tuổi tính đến ngày bay cuối.',
  CHD: 'Trẻ em phải từ 2 đến dưới 12 tuổi tính đến ngày bay cuối.',
  INF: 'Em bé phải dưới 2 tuổi tính đến ngày bay cuối.',
};

/** @returns {{[field]: message}} */
export function passengerErrors(p, { paxType, lastFlightDate, today }) {
  const errors = {};
  for (const [field, message] of Object.entries(REQUIRED)) if (!p[field]?.trim()) errors[field] = message;
  for (const field of ['lastName', 'firstName']) {
    if (!errors[field] && !/^[A-Z ]+$/.test(normalizeName(p[field]))) errors[field] = 'Chỉ gồm chữ cái và dấu cách.';
  }
  if (!errors.dob) {
    const { min, max } = dobRange(paxType, lastFlightDate, today);
    if (p.dob < min || p.dob > max) errors.dob = DOB_RULE[paxType];
  }
  if (!errors.passportNo && !/^[A-Za-z0-9]{6,9}$/.test(p.passportNo.trim())) {
    errors.passportNo = 'Số hộ chiếu gồm 6 đến 9 chữ cái hoặc chữ số.';
  }
  const minExpiry = addMonths(lastFlightDate, 6);
  if (!errors.passportExpiry && p.passportExpiry < minExpiry) {
    errors.passportExpiry = `Hộ chiếu phải còn hạn ít nhất 6 tháng, tức đến ${minExpiry.split('-').reverse().join('/')} hoặc muộn hơn.`;
  }
  return errors;
}

export const contactErrors = ({ email, phone }) => ({
  ...(!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim()) && { email: 'Email không đúng định dạng.' }),
  ...(!/^\d{9,11}$/.test(phone.replace(/[\s.-]/g, '')) && { phone: 'Số điện thoại gồm 9 đến 11 chữ số.' }),
});
