import { addMonths, ageOn, isValidDate } from './flightTime.js';

export const PASSPORT_MIN_MONTHS = 6;
export const PAX_LABEL = Object.freeze({ ADT: 'Người lớn', CHD: 'Trẻ em', INF: 'Em bé' });

/** Bỏ dấu tiếng Việt và viết hoa, như trên hộ chiếu (UC04, 2a). */
export const normalizeName = (value) =>
  String(value ?? '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[đĐ]/g, 'D')
    .toUpperCase()
    .trim()
    .replace(/\s+/g, ' ');

/** Ngày hết hạn hộ chiếu sớm nhất được chấp nhận (QT04). */
export const minPassportExpiry = (lastFlightDate) => addMonths(lastFlightDate, PASSPORT_MIN_MONTHS);

const matchesPaxType = (paxType, age) => {
  if (paxType === 'ADT') return age >= 12;
  if (paxType === 'CHD') return age >= 2 && age < 12;
  return age >= 0 && age < 2;
};

const AGE_RULE = {
  ADT: 'Người lớn phải từ 12 tuổi',
  CHD: 'Trẻ em phải từ 2 đến dưới 12 tuổi',
  INF: 'Em bé phải dưới 2 tuổi',
};

/** Danh sách loại khách theo thứ tự: người lớn, trẻ em, em bé. */
export const paxTypesOf = ({ adults, children, infants }) => [
  ...Array(adults).fill('ADT'),
  ...Array(children).fill('CHD'),
  ...Array(infants).fill('INF'),
];

/**
 * Chuẩn hóa và kiểm tra một hành khách.
 * Tuổi và hạn hộ chiếu tính theo ngày bay cuối (ngày về với vé khứ hồi).
 * @returns {{passenger, errors: Array, passportExpiring: boolean}}
 */
export function checkPassenger(input, { seq, paxType, firstFlightDate, lastFlightDate, today }) {
  const raw = input ?? {};
  const passenger = {
    seq,
    paxType,
    lastName: normalizeName(raw.lastName),
    firstName: normalizeName(raw.firstName),
    gender: raw.gender,
    dob: raw.dob,
    nationality: String(raw.nationality ?? '').trim().toUpperCase(),
    passportNo: String(raw.passportNo ?? '').trim().toUpperCase(),
    passportExpiry: raw.passportExpiry,
    needAssistance: raw.needAssistance === true,
  };
  const errors = [];
  const add = (field, message) => errors.push({ seq, field, message });

  for (const [field, label] of [['lastName', 'Họ'], ['firstName', 'Tên đệm và tên']]) {
    if (!passenger[field]) add(field, `Vui lòng nhập ${label.toLowerCase()}.`);
    else if (!/^[A-Z]+( [A-Z]+)*$/.test(passenger[field])) add(field, `${label} chỉ gồm chữ cái và dấu cách.`);
    else if (passenger[field].length > 50) add(field, `${label} dài tối đa 50 ký tự.`);
  }
  if (!['M', 'F'].includes(passenger.gender)) add('gender', 'Vui lòng chọn giới tính.');
  if (!/^[A-Z]{2}$/.test(passenger.nationality)) add('nationality', 'Vui lòng chọn quốc tịch.');
  if (!/^[A-Z0-9]{6,9}$/.test(passenger.passportNo)) {
    add('passportNo', 'Số hộ chiếu gồm 6 đến 9 chữ cái hoặc chữ số.');
  }

  if (!isValidDate(passenger.dob)) add('dob', 'Vui lòng nhập ngày sinh hợp lệ.');
  else if (passenger.dob > today || passenger.dob > firstFlightDate) add('dob', 'Ngày sinh không được ở tương lai.');
  else if (!matchesPaxType(paxType, ageOn(passenger.dob, lastFlightDate))) {
    add('dob', `${AGE_RULE[paxType]} tính đến ngày bay cuối.`);
  }

  let passportExpiring = false;
  if (!isValidDate(passenger.passportExpiry)) add('passportExpiry', 'Vui lòng nhập ngày hết hạn hợp lệ.');
  else {
    const min = minPassportExpiry(lastFlightDate);
    if (passenger.passportExpiry < min) {
      passportExpiring = true;
      const shown = min.split('-').reverse().join('/');
      errors.push({
        seq,
        field: 'passportExpiry',
        message: `Hộ chiếu phải còn hạn ít nhất 6 tháng, tức đến ${shown} hoặc muộn hơn.`,
        minExpiry: min,
      });
    }
  }
  return { passenger, errors, passportExpiring };
}
