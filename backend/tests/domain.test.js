import { describe, expect, it } from 'vitest';
import { canTransition } from '../src/domain/bookingStatus.js';
import { addMonths, ageOn, arrivalOf, isValidDate } from '../src/domain/flightTime.js';
import { checkPassenger, normalizeName } from '../src/domain/passportRules.js';
import { calculatePrice } from '../src/domain/priceCalculator.js';
import { seatPrice, seatRuleViolation } from '../src/domain/seatRules.js';

describe('flightTime', () => {
  it('tính giờ đến theo giờ địa phương, kể cả qua ngày', () => {
    expect(arrivalOf('2027-01-15', '13:50', 330, 7, 9)).toMatchObject({ arriveTime: '21:20', arriveDayOffset: 0 });
    expect(arrivalOf('2027-01-15', '23:30', 330, 7, 9)).toMatchObject({ arriveTime: '07:00', arriveDayOffset: 1 });
    expect(arrivalOf('2027-01-15', '00:30', 60, 9, 7)).toMatchObject({ arriveTime: '23:30', arriveDayOffset: -1 });
  });

  it('cộng tháng và tính tuổi ở các mốc biên', () => {
    expect(addMonths('2026-08-31', 6)).toBe('2027-02-28');
    expect(addMonths('2027-07-15', 6)).toBe('2028-01-15');
    expect(ageOn('2015-01-16', '2027-01-15')).toBe(11);
    expect(ageOn('2015-01-15', '2027-01-15')).toBe(12);
    expect(isValidDate('2027-02-29')).toBe(false);
  });
});

describe('priceCalculator', () => {
  it('khớp ví dụ ở Hình 4.15 và Hình 4.16', () => {
    const segment = { adultFare: 4_464_000, serviceFee: 100_000 };
    const two = { ADT: 2, CHD: 0, INF: 0 };
    expect(calculatePrice([segment, segment], two, [{ price: 450_000 }, { price: 150_000 }]).total).toBe(23_856_000);
    expect(calculatePrice([segment], { ADT: 1, CHD: 0, INF: 0 }).total).toBe(5_814_000);
  });
});

describe('seatRules', () => {
  it.each([['1A', 450_000], ['3F', 450_000], ['4A', 250_000], ['8F', 250_000], ['9A', 150_000], ['10F', 150_000],
    ['11A', 400_000], ['12F', 400_000], ['13A', 150_000], ['18F', 150_000]])('ghế %s giá %i', (seatNo, price) => {
    expect(seatPrice(seatNo, false)).toBe(price);
    expect(seatPrice(seatNo, true)).toBe(0);
  });

  it('hàng thoát hiểm chỉ dành cho người lớn không cần hỗ trợ', () => {
    expect(seatRuleViolation({ paxType: 'ADT', needAssistance: false }, '11A')).toBeNull();
    expect(seatRuleViolation({ paxType: 'ADT', needAssistance: true }, '11A')).toBeTruthy();
    expect(seatRuleViolation({ paxType: 'CHD' }, '12F')).toBeTruthy();
    expect(seatRuleViolation({ paxType: 'CHD' }, '13A')).toBeNull();
    expect(seatRuleViolation({ paxType: 'INF' }, '13A')).toBeTruthy();
  });
});

describe('passportRules', () => {
  const context = { seq: 1, paxType: 'ADT', firstFlightDate: '2027-01-15', lastFlightDate: '2027-01-22', today: '2026-12-24' };
  const person = {
    lastName: 'Trần', firstName: 'Bích', gender: 'F', dob: '1995-05-05', nationality: 'VN', passportNo: 'C1234567',
    passportExpiry: '2027-07-22',
  };

  it('chấp nhận đúng ngày tối thiểu, từ chối trước đó một ngày', () => {
    expect(checkPassenger(person, context).errors).toEqual([]);
    expect(checkPassenger({ ...person, passportExpiry: '2027-07-21' }, context).passportExpiring).toBe(true);
  });

  it('báo lỗi mọi trường bắt buộc khi để trống', () => {
    const fields = checkPassenger({}, context).errors.map((e) => e.field);
    expect(fields).toEqual(['lastName', 'firstName', 'gender', 'nationality', 'passportNo', 'dob', 'passportExpiry']);
  });

  it('bỏ dấu tiếng Việt', () => expect(normalizeName(' đỗ  Thị Ước ')).toBe('DO THI UOC'));
});

describe('bookingStatus', () => {
  it('chỉ cho chuyển trạng thái theo Hình 4.10', () => {
    expect(canTransition('ON_HOLD', 'PAID')).toBe(true);
    expect(canTransition('ON_HOLD', 'TICKETED')).toBe(false);
    expect(canTransition('CANCELLED', 'TICKETED')).toBe(false);
    expect(canTransition('EXPIRED', 'PAID')).toBe(false);
  });
});
