import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { createTestApp, DEPART, draft, hold, RETURN, seat, TODAY, VJ938 } from './helpers.js';
import { addDays } from '../src/domain/flightTime.js';

let app;
beforeAll(async () => { app = await createTestApp(); });
afterAll(() => app.close());

const search = (query = '') => app.guest.get(`/flights?from=HAN&to=NRT&date=${DEPART}&adults=1${query}`);

describe('UC01, UC02: tìm chuyến', () => {
  it('TC01: HAN → NRT có 6 chuyến của 4 hãng, rẻ nhất VJ 938', async () => {
    const { status, body } = await search();
    expect(status).toBe(200);
    expect(body.flights).toHaveLength(6);
    expect(new Set(body.flights.map((f) => f.airlineCode)).size).toBe(4);
    expect(body.flights[0]).toMatchObject({
      flightNo: 'VJ 938', departTime: '13:50', arriveTime: '21:20', arriveDayOffset: 0, durationMin: 330, serviceFee: 100_000,
    });
    expect(body.flights[0].fares.map((f) => f.adultFare)).toEqual([4_464_000, 6_026_000, 12_946_000]);
    expect(body.flights[1].fares.map((f) => f.adultFare)).toEqual([4_836_000, 6_529_000, 14_024_000]);
    expect(body.warnings).toEqual([]);
  });

  it('TC02: Vietravel Airlines không phản hồi, sau 5 giây hiện 5 chuyến của 3 hãng kèm cảnh báo', async () => {
    await app.switchOn('AIRLINE_TIMEOUT');
    const start = Date.now();
    const { body } = await search();
    await app.switchOff('AIRLINE_TIMEOUT');
    expect(Date.now() - start).toBeGreaterThanOrEqual(4900);
    expect(Date.now() - start).toBeLessThan(7000);
    expect(body.flights).toHaveLength(5);
    expect(new Set(body.flights.map((f) => f.airlineCode))).toEqual(new Set(['VN', 'VJ', 'QH']));
    expect(body.warnings).toEqual([{ airlineCode: 'VU', message: 'Vietravel Airlines tạm thời không có dữ liệu.' }]);
  });

  it('ghi "hết chỗ" cho hạng giá không còn chỗ', async () => {
    const { body } = await search();
    expect(body.flights.find((f) => f.airlineCode === 'VU').fares[2]).toMatchObject({ id: 'BUSINESS', available: false });
  });

  it.each([
    ['em bé nhiều hơn người lớn', `from=HAN&to=NRT&date=${DEPART}&adults=1&infants=2`, 'infants'],
    ['ngày bay ở quá khứ', `from=HAN&to=NRT&date=${addDays(TODAY, -1)}&adults=1`, 'date'],
    ['ngày về trước ngày đi', `from=HAN&to=NRT&date=${RETURN}&returnDate=${DEPART}&adults=1`, 'returnDate'],
    ['sân bay không có trong danh mục', `from=HAN&to=XXX&date=${DEPART}&adults=1`, 'to'],
    ['số khách không phải số', `from=HAN&to=NRT&date=${DEPART}&adults=abc`, 'adults'],
    ['ngày không tồn tại', 'from=HAN&to=NRT&date=2027-02-30&adults=1', 'date'],
  ])('báo VALIDATION_ERROR khi %s', async (_name, query, field) => {
    const { status, body } = await app.guest.get(`/flights?${query}`);
    expect(status).toBe(400);
    expect(body.code).toBe('VALIDATION_ERROR');
    expect(body.details.fields[0].field).toBe(field);
  });
});

describe('UC05: chọn ghế', () => {
  it('TC05: trẻ em chọn ghế 11A bị từ chối', async () => {
    const api = await app.newCustomer();
    const booking = await draft(api, { people: [['ADT'], ['CHD']] });
    const res = await seat(api, booking, 1, 0, '11A');
    expect(res.status).toBe(422);
    expect(res.body.code).toBe('SEAT_RULE_VIOLATION');
    expect((await seat(api, booking, 0, 0, '11A')).body.price.seat).toBe(400_000);
  });

  it('TC06: hai khách trong đơn cùng chọn 15C, người thứ hai bị từ chối', async () => {
    const api = await app.newCustomer();
    const booking = await draft(api, { people: [['ADT'], ['ADT']] });
    expect((await seat(api, booking, 0, 0, '15C')).status).toBe(200);
    const res = await seat(api, booking, 1, 0, '15C');
    expect(res.status).toBe(422);
    expect(res.body.message).toContain('15C');
  });

  it('TC07: ghế vừa bị đơn khác giữ thì bị bỏ khỏi đơn, chọn lại rồi giữ được', async () => {
    const [first, second] = [await app.newCustomer(), await app.newCustomer()];
    const a = await draft(first);
    const b = await draft(second);
    await seat(first, a, 0, 0, '16A');
    await seat(second, b, 0, 0, '16A');
    expect((await hold(first, a)).body.status).toBe('ON_HOLD');

    const res = await hold(second, b);
    expect(res.status).toBe(409);
    expect(res.body).toMatchObject({ code: 'SEAT_TAKEN', details: { seats: [{ segmentId: b.segments[0].id, seatNo: '16A' }] } });
    const { body: after } = await second.get(`/bookings/${b.id}`);
    expect(after).toMatchObject({ status: 'DRAFT', price: { seat: 0 } });
    expect(after.passengers[0].seats).toEqual({});

    expect((await seat(second, b, 0, 0, '16A')).body.code).toBe('SEAT_TAKEN');
    expect((await seat(second, b, 0, 0, '16B')).status).toBe(200);
    expect((await hold(second, b)).body.status).toBe('ON_HOLD');
  });

  it('TC07: công tắc SEAT_TAKEN tạo đúng tình huống trên một lần', async () => {
    const api = await app.newCustomer();
    const booking = await draft(api);
    await seat(api, booking, 0, 0, '17A');
    await app.switchOn('SEAT_TAKEN');
    expect((await hold(api, booking)).body.code).toBe('SEAT_TAKEN');
    await seat(api, booking, 0, 0, '17B');
    expect((await hold(api, booking)).status).toBe(200);
  });

  it('TC08: hạng Thương gia chọn ghế 2A miễn phí', async () => {
    const api = await app.newCustomer();
    const booking = await draft(api, { flights: [{ ...VJ938, fareId: 'BUSINESS' }] });
    const { body } = await seat(api, booking, 0, 0, '2A');
    expect(body.passengers[0].seats[booking.segments[0].id]).toMatchObject({ seatNo: '2A', price: 0 });
    expect(body.price).toMatchObject({ seat: 0, total: 12_946_000 + 1_350_000 });
  });

  it('TC20: khách cần hỗ trợ bị từ chối ghế 12A, được gán 14A giá 150.000 ₫', async () => {
    const api = await app.newCustomer();
    const booking = await draft(api, { people: [['ADT', { needAssistance: true }]] });
    expect((await seat(api, booking, 0, 0, '12A')).body.code).toBe('SEAT_RULE_VIOLATION');
    expect((await seat(api, booking, 0, 0, '14A')).body.price.seat).toBe(150_000);
  });

  it('đổi ghế thay ghế cũ, bỏ chọn đưa giá ghế về 0; em bé không có ghế', async () => {
    const api = await app.newCustomer();
    const booking = await draft(api, { people: [['ADT'], ['INF']] });
    await seat(api, booking, 0, 0, '2A');
    expect((await seat(api, booking, 0, 0, '9A')).body.price.seat).toBe(150_000);
    expect((await seat(api, booking, 0, 0, null)).body.price.seat).toBe(0);
    expect((await seat(api, booking, 1, 0, '9A')).body.code).toBe('SEAT_RULE_VIOLATION');
    expect((await seat(api, booking, 0, 0, '19A')).body.code).toBe('VALIDATION_ERROR');
  });

  it('sơ đồ có 108 ghế, mọi ghế có giá, ghế có người theo Hình 4.15', async () => {
    const api = await app.newCustomer();
    const booking = await draft(api);
    const { body } = await api.get(`/segments/${booking.segments[0].id}/seatmap`);
    expect(body.seats).toHaveLength(108);
    expect(body.seats.every((s) => s.price > 0)).toBe(true);
    for (const seatNo of ['1B', '2C', '15F']) expect(body.seats.find((s) => s.seatNo === seatNo).available).toBe(false);
  });
});

describe('Tranh chấp ghế', () => {
  it('bốn đơn giữ cùng một ghế cùng lúc: chỉ một đơn giữ được', async () => {
    const clients = await Promise.all([1, 2, 3, 4].map(() => app.newCustomer()));
    const bookings = await Promise.all(clients.map((c) => draft(c)));
    const picks = await Promise.all(clients.map((c, i) => seat(c, bookings[i], 0, 0, '18A')));
    expect(picks.map((r) => r.status)).toEqual([200, 200, 200, 200]);
    const results = await Promise.all(clients.map((c, i) => hold(c, bookings[i])));
    expect(results.map((r) => r.status).sort()).toEqual([200, 409, 409, 409]);
  });
});
