import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { addMonths } from '../src/domain/flightTime.js';
import {
  createTestApp, DEPART, draft, EMAIL, heldBooking, hold, pax, pay, seat, ticketsOf, TODAY, VJ938, VJ939,
} from './helpers.js';

let app;
beforeAll(async () => { app = await createTestApp(); });
afterAll(() => app.close());

describe('Đặt vé trọn luồng', () => {
  it('TC03: khứ hồi 2 người lớn, 4 ghế, tổng 24.256.000 ₫, có 4 số vé', async () => {
    const api = await app.customer();
    const booking = await draft(api, { flights: [VJ938, VJ939], people: [['ADT'], ['ADT', { firstName: 'Thị Bích' }]] });
    await seat(api, booking, 0, 0, '2A');
    await seat(api, booking, 1, 0, '15D');
    await seat(api, booking, 0, 1, '5D');
    await seat(api, booking, 1, 1, '13A');
    const { body: held } = await hold(api, booking);
    expect(held.price).toEqual({ fare: 17_856_000, tax: 5_000_000, seat: 1_000_000, serviceFee: 400_000, total: 24_256_000 });
    const [yy, mm, dd] = TODAY.slice(2).split('-');
    expect(held.code).toMatch(new RegExp(`^DL-VJ-${yy}${dd}${mm}-\\d{5}$`));
    expect(held.segments[0].pnr).toMatch(/^[A-Z0-9]{6}$/);
    expect(held.segments[1].pnr).toBe(held.segments[0].pnr);

    const { status, body } = await pay(api, held);
    expect(status).toBe(200);
    expect(body.status).toBe('TICKETED');
    expect(new Set(ticketsOf(body)).size).toBe(4);
    expect((await app.container.notifications.listRecent())[0]).toMatchObject({ recipient: EMAIL });
  });

  it('khứ hồi khác hãng dùng hai mã đặt chỗ', async () => {
    const api = await app.newCustomer();
    const held = await heldBooking(api, { flights: [VJ938, { ...VJ939, flightId: VJ939.flightId.replace('VJ939', 'VN311') }] });
    expect(held.segments[0].pnr).not.toBe(held.segments[1].pnr);
    const { body } = await pay(api, held);
    expect(ticketsOf(body).map((t) => t.slice(0, 3))).toEqual(['978', '738']);
  });

  it('giá trẻ em 75%, em bé 10%, thuế em bé 300.000 ₫', async () => {
    const api = await app.newCustomer();
    const { price } = await draft(api, { people: [['ADT'], ['CHD'], ['INF']] });
    expect(price).toEqual({
      fare: 4_464_000 + 3_348_000 + 446_400, tax: 2_800_000, seat: 0, serviceFee: 300_000, total: 11_358_400,
    });
  });

  it('không giữ chỗ khi thiếu hành khách, không thanh toán khi chưa đọc điều kiện', async () => {
    const api = await app.newCustomer();
    const { body } = await api.post('/bookings', { flights: [VJ938], adults: 1 });
    expect((await hold(api, body)).body.code).toBe('VALIDATION_ERROR');
    const held = await heldBooking(api);
    const res = await api.post('/payments', { bookingId: held.id, method: 'CARD', acceptedTerms: false });
    expect(res.body.code).toBe('VALIDATION_ERROR');
  });

  it('từ chối chuyến về không khớp hành trình', async () => {
    const api = await app.newCustomer();
    const res = await api.post('/bookings', { flights: [VJ938, VJ938], adults: 1 });
    expect(res.body.code).toBe('VALIDATION_ERROR');
  });
});

describe('UC04: hành khách', () => {
  const save = async (list, flights = [VJ938]) => {
    const api = await app.newCustomer();
    const { body } = await api.post('/bookings', { flights, adults: list.length });
    return api.put(`/bookings/${body.id}/passengers`, { passengers: list });
  };

  it('TC04: hộ chiếu còn hạn 4 tháng bị từ chối, nêu ngày tối thiểu', async () => {
    const { status, body } = await save([pax('ADT', { passportExpiry: addMonths(DEPART, 4) })]);
    expect(status).toBe(422);
    expect(body.code).toBe('PASSPORT_EXPIRING');
    expect(body.details.fields).toEqual([expect.objectContaining({ seq: 1, field: 'passportExpiry', minExpiry: addMonths(DEPART, 6) })]);
  });

  it('vé khứ hồi tính hạn hộ chiếu theo ngày về', async () => {
    const passportExpiry = addMonths(DEPART, 6);
    expect((await save([pax('ADT', { passportExpiry })])).status).toBe(200);
    expect((await save([pax('ADT', { passportExpiry })], [VJ938, VJ939])).body.code).toBe('PASSPORT_EXPIRING');
  });

  it('bỏ dấu tên, từ chối sai tuổi và trùng hộ chiếu', async () => {
    const ok = await save([pax('ADT', { lastName: 'Đặng', firstName: 'Thị  Ánh Nguyệt' })]);
    expect(ok.body.passengers[0]).toMatchObject({ lastName: 'DANG', firstName: 'THI ANH NGUYET' });
    const young = await save([pax('ADT', { dob: addMonths(TODAY, -60) })]);
    expect(young.body.details.fields[0]).toMatchObject({ seq: 1, field: 'dob' });
    const same = await save([pax('ADT', { passportNo: 'C7654321' }), pax('ADT', { passportNo: 'c7654321' })]);
    expect(same.body.details.fields[0]).toMatchObject({ seq: 2, field: 'passportNo' });
  });

  it('sửa khách thành cần hỗ trợ thì ghế thoát hiểm đã chọn bị bỏ, ghế khác giữ nguyên', async () => {
    const api = await app.newCustomer();
    const booking = await draft(api, { people: [['ADT'], ['ADT']] });
    await seat(api, booking, 0, 0, '12A');
    await seat(api, booking, 1, 0, '9A');
    const { body } = await api.put(`/bookings/${booking.id}/passengers`, { passengers: [pax('ADT', { needAssistance: true }), pax()] });
    expect(body.price.seat).toBe(150_000);
    expect(body.passengers.map((p) => p.id)).toEqual(booking.passengers.map((p) => p.id));
  });
});

describe('UC06, UC07: thanh toán và xuất vé', () => {
  it('TC09: quá hạn giữ chỗ thì "Hết hạn", trả ghế, thanh toán báo HOLD_EXPIRED', async () => {
    const own = await createTestApp();
    try {
      const api = await own.customer();
      const booking = await draft(api);
      await seat(api, booking, 0, 0, '14A');
      await hold(api, booking);
      own.skipMinutes(14);
      expect(await own.container.bookingService.expireOverdue()).toBe(0);
      own.skipMinutes(2);
      expect(await own.container.bookingService.expireOverdue()).toBe(1);
      expect((await api.get(`/bookings/${booking.id}`)).body.status).toBe('EXPIRED');
      const res = await pay(api, booking);
      expect(res.status).toBe(410);
      expect(res.body.code).toBe('HOLD_EXPIRED');
      expect((await seat(api, await draft(api), 0, 0, '14A')).status).toBe(200);

      // Bộ quét chưa chạy thì thanh toán vẫn bị chặn.
      const second = await heldBooking(api);
      own.skipMinutes(16);
      expect((await pay(api, second)).body.code).toBe('HOLD_EXPIRED');
    } finally {
      await own.close();
    }
  });

  it('TC10: giá tăng 300.000 ₫, chỉ thu khi khách đồng ý', async () => {
    const api = await app.newCustomer();
    const held = await heldBooking(api);
    await app.switchOn('PRICE_CHANGED');
    const res = await pay(api, held);
    expect(res.status).toBe(409);
    expect(res.body).toMatchObject({
      code: 'PRICE_CHANGED', details: { oldTotal: 5_814_000, newTotal: 6_114_000, difference: 300_000 },
    });
    const { body: waiting } = await api.get(`/bookings/${held.id}`);
    expect(waiting).toMatchObject({ status: 'ON_HOLD', price: { total: 5_814_000 }, payments: [] });
    // Bấm thanh toán lại mà chưa đồng ý thì vẫn không thu tiền.
    expect((await pay(api, held)).body.code).toBe('PRICE_CHANGED');
    expect((await api.post(`/bookings/${held.id}/accept-price`, { newTotal: 5_000_000 })).status).toBe(409);

    expect((await api.post(`/bookings/${held.id}/accept-price`, { newTotal: 6_114_000 })).status).toBe(200);
    const { body } = await pay(api, held);
    expect(body.status).toBe('TICKETED');
    expect(body.payments).toEqual([expect.objectContaining({ type: 'CHARGE', amount: 6_114_000, status: 'SUCCESS' })]);
  });

  it('TC18: thanh toán thất bại rồi thử lại thành công', async () => {
    const api = await app.newCustomer();
    const held = await heldBooking(api);
    await app.switchOn('PAYMENT_FAILED');
    const res = await pay(api, held);
    expect(res.status).toBe(402);
    expect(res.body.code).toBe('PAYMENT_FAILED');
    expect((await api.get(`/bookings/${held.id}`)).body.status).toBe('ON_HOLD');
    const { body } = await pay(api, held);
    expect(body.status).toBe('TICKETED');
    expect(body.payments.map((p) => p.status)).toEqual(['FAILED', 'SUCCESS']);
  });

  it('bấm thanh toán hai lần cùng lúc chỉ bị thu tiền một lần', async () => {
    const api = await app.newCustomer();
    const held = await heldBooking(api);
    const results = await Promise.all([pay(api, held), pay(api, held), pay(api, held)]);
    expect(results.map((r) => r.status).sort()).toEqual([200, 409, 409]);
    const { body } = await api.get(`/bookings/${held.id}`);
    expect(body.payments).toHaveLength(1);
    expect(ticketsOf(body)).toHaveLength(1);
  });
});

describe('QT10: hạn mức giữ chỗ', () => {
  it('TC15: đơn thứ ba bị từ chối, thanh toán một đơn thì giữ tiếp được', async () => {
    const api = await app.newCustomer();
    const first = await heldBooking(api);
    await heldBooking(api);
    const third = await draft(api);
    const res = await hold(api, third);
    expect(res.status).toBe(429);
    expect(res.body.code).toBe('HOLD_LIMIT_REACHED');
    expect((await api.get('/customers/me/bookings')).body).toMatchObject({ holding: 2, holdLimit: 2 });
    await pay(api, first);
    expect((await hold(api, third)).status).toBe(200);
  });

  it('ba yêu cầu giữ chỗ cùng lúc không vượt hạn mức', async () => {
    const api = await app.newCustomer();
    const drafts = [await draft(api), await draft(api), await draft(api)];
    const results = await Promise.all(drafts.map((d) => hold(api, d)));
    expect(results.map((r) => r.status).sort()).toEqual([200, 200, 429]);
  });
});

describe('UC08, UC15: tra cứu và quyền truy cập', () => {
  it('tra cứu cần khớp cả mã đơn và email, che số hộ chiếu', async () => {
    const api = await app.newCustomer();
    const held = await heldBooking(api);
    const { status, body } = await app.guest.get(`/bookings/lookup?code=${held.code.toLowerCase()}&email=${EMAIL}`);
    expect(status).toBe(200);
    expect(body.passengers[0].passportNo).toMatch(/^C\d\*+\d\d$/);
    expect(body.passengers[0]).not.toHaveProperty('dob');
    const wrongEmail = await app.guest.get(`/bookings/lookup?code=${held.code}&email=khac@example.com`);
    const wrongCode = await app.guest.get(`/bookings/lookup?code=DL-VJ-000000-99999&email=${EMAIL}`);
    expect(wrongEmail.status).toBe(404);
    expect(wrongEmail.body).toEqual(wrongCode.body);
  });

  it('khách chưa đăng nhập nhận 401, khách khác nhận 404', async () => {
    const booking = await draft(await app.newCustomer());
    const other = await app.newCustomer();
    expect((await app.guest.post('/bookings', { flights: [VJ938], adults: 1 })).body.code).toBe('UNAUTHORIZED');
    expect((await other.get(`/bookings/${booking.id}`)).status).toBe(404);
    expect((await hold(other, booking)).status).toBe(404);
    expect((await pay(other, booking)).status).toBe(404);
    expect((await other.get(`/segments/${booking.segments[0].id}/seatmap`)).status).toBe(404);
  });

  it('đăng ký kiểm tra dữ liệu và email trùng; đăng nhập sai báo lỗi chung', async () => {
    const info = { fullName: 'Trần Bình', email: 'binh@example.com', phone: '0901234567', password: 'matkhau1' };
    expect((await app.guest.post('/auth/register', { ...info, password: '123' })).body.code).toBe('VALIDATION_ERROR');
    expect((await app.guest.post('/auth/register', info)).status).toBe(201);
    expect((await app.guest.post('/auth/register', { ...info, email: 'BINH@example.com' })).body.code).toBe('VALIDATION_ERROR');
    const wrongPassword = await app.guest.post('/auth/login', { email: info.email, password: 'sai' });
    const wrongEmail = await app.guest.post('/auth/login', { email: 'khong@example.com', password: 'sai' });
    expect(wrongPassword.status).toBe(401);
    expect(wrongPassword.body).toEqual(wrongEmail.body);
  });
});
