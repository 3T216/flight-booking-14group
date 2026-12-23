import { describe, expect, it } from 'vitest';
import { safeNext } from '../pages/CustomerAuth.jsx';
import { formatCountdown, formatDate, formatDuration, paxSummary, vnd } from './format.js';
import { estimatePrice } from './price.js';
import { addMonths, contactErrors, dobRange, normalizeName, passengerErrors } from './validation.js';

const context = { paxType: 'ADT', lastFlightDate: '2027-01-22', today: '2026-12-24' };
const person = {
  lastName: 'NGUYEN', firstName: 'VAN AN', gender: 'M', dob: '1995-05-05', nationality: 'VN', passportNo: 'C1234567', passportExpiry: '2027-07-22',
};

describe('format', () => {
  it('hiển thị tiền, ngày, thời gian theo kiểu Việt Nam', () => {
    expect(vnd(24256000)).toBe('24.256.000 ₫');
    expect(formatDate('2027-01-15')).toBe('15/01/2027');
    expect(formatDuration(330)).toBe('5 giờ 30 phút');
    expect(formatDuration(120)).toBe('2 giờ');
    expect(formatCountdown(872)).toBe('14:32');
    expect(paxSummary({ adults: '2', children: '0', infants: '1' })).toBe('2 người lớn, 1 em bé');
  });
});

describe('estimatePrice', () => {
  const config = { fareRatio: { ADT: 1, CHD: 0.75, INF: 0.1 }, tax: { ADT: 1250000, CHD: 1250000, INF: 300000 } };
  const choice = { flight: { serviceFee: 100000 }, fare: { adultFare: 4464000 } };
  it('khớp số tiền máy chủ tính trong báo cáo', () => {
    expect(estimatePrice([choice], { adults: '1', children: '0', infants: '0' }, config).total).toBe(5814000);
    expect(estimatePrice([choice, choice], { adults: '2', children: '0', infants: '0' }, config).total).toBe(23256000);
    expect(estimatePrice([choice], { adults: '1', children: '1', infants: '1' }, config).total).toBe(11358400);
  });
});

describe('validation', () => {
  it('chấp nhận hành khách hợp lệ và tên có dấu', () => {
    expect(passengerErrors(person, context)).toEqual({});
    expect(passengerErrors({ ...person, lastName: 'Đặng' }, context)).toEqual({});
    expect(normalizeName('Đặng Thị Ước')).toBe('DANG THI UOC');
  });

  it('báo hộ chiếu còn dưới 6 tháng kèm ngày tối thiểu', () => {
    expect(passengerErrors({ ...person, passportExpiry: '2027-07-21' }, context).passportExpiry).toContain('22/07/2027');
  });

  it('kiểm tra tuổi theo loại khách ở các mốc biên', () => {
    expect(addMonths('2027-08-31', 6)).toBe('2028-02-29');
    expect(dobRange('ADT', '2027-01-22', '2026-12-24').max).toBe('2015-01-22');
    expect(dobRange('CHD', '2027-01-22', '2026-12-24')).toEqual({ min: '2015-01-23', max: '2025-01-22' });
    expect(dobRange('INF', '2027-01-22', '2026-12-24')).toEqual({ min: '2025-01-23', max: '2026-12-24' });
    expect(passengerErrors({ ...person, dob: '2020-01-01' }, context)).toHaveProperty('dob');
  });

  it('báo mọi ô còn trống và liên hệ sai', () => {
    const blank = Object.fromEntries(Object.keys(person).map((k) => [k, '']));
    expect(Object.keys(passengerErrors(blank, context))).toHaveLength(7);
    expect(Object.keys(contactErrors({ email: 'sai', phone: '123' }))).toEqual(['email', 'phone']);
    expect(contactErrors({ email: 'an@example.com', phone: '0912 345 678' })).toEqual({});
  });
});

describe('safeNext', () => {
  it('chỉ chuyển tới trang trong ứng dụng', () => {
    expect(safeNext('/ket-qua?from=HAN')).toBe('/ket-qua?from=HAN');
    for (const bad of ['//evil.example', '/\\evil.example', 'https://evil.example', '', null]) expect(safeNext(bad)).toBe('/don-cua-toi');
  });
});
