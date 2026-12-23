import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { createTestApp, DEPART, EMAIL, heldBooking, pay, seat, draft, hold, ticketsOf, VJ938, VJ939 } from './helpers.js';

let app;
let staff;
let manager;
beforeAll(async () => {
  app = await createTestApp();
  staff = await app.staff();
  manager = await app.manager();
});
afterAll(() => app.close());

const act = (code, action, note) => staff.post(`/admin/bookings/${code}/${action}`, { note });
const search = async () => (await app.guest.get(`/flights?from=HAN&to=NRT&date=${DEPART}`)).body.flights;
const lastEmail = async () => (await app.container.notifications.listRecent(1))[0];

async function failedBooking(api) {
  const held = await heldBooking(api);
  await app.switchOn('ISSUE_FAILED');
  return (await pay(api, held)).body;
}

async function ticketedBooking(api, options) {
  return (await pay(api, await heldBooking(api, options))).body;
}

const requestCancel = (booking) =>
  app.guest.post(`/bookings/${booking.code}/cancel-request`, { email: EMAIL, reason: 'CHANGE_PLAN', note: 'Đổi lịch' });

describe('UC11: xử lý đơn', () => {
  it('TC11, TC12: xuất vé lỗi thì "Cần xử lý"; nhân viên đặt lại có mã mới, không thu thêm', async () => {
    const api = await app.newCustomer();
    const booking = await failedBooking(api);
    expect(booking.status).toBe('NEEDS_ACTION');
    expect(ticketsOf(booking)).toEqual([]);

    const { body: detail } = await staff.get(`/admin/bookings/${booking.code}`);
    expect(detail.allowedActions).toEqual(['rebook', 'refund']);
    expect(detail.logs.at(-1).note).toContain('Hãng báo lỗi khi xuất vé');

    const { status, body } = await act(booking.code, 'rebook', 'Đã gọi khách');
    expect(status).toBe(200);
    expect(body.status).toBe('TICKETED');
    expect(body.segments[0].pnr).not.toBe(booking.segments[0].pnr);
    expect(ticketsOf(body)).toHaveLength(1);
    expect(body.payments).toHaveLength(1);
    expect(body.logs.at(-1)).toMatchObject({ actor: 'Lê Thị Hoa', action: 'Đặt lại và xuất vé' });
    expect((await lastEmail()).subject).toContain('Vé điện tử');

    // Khách không thấy tên nhân viên.
    const { body: seen } = await api.get(`/bookings/${booking.id}`);
    expect(seen.logs.at(-1).actor).toBe('Đại lý');
  });

  it('đặt lại không được thì đơn vẫn "Cần xử lý"; hủy và hoàn đủ tiền', async () => {
    const booking = await failedBooking(await app.newCustomer());
    await app.switchOn('ISSUE_FAILED');
    expect((await act(booking.code, 'rebook')).body.code).toBe('ISSUE_FAILED');
    const { body } = await act(booking.code, 'refund', 'Khách đồng ý hoàn');
    expect(body.status).toBe('CANCELLED');
    expect(body.payments.at(-1)).toMatchObject({ type: 'REFUND', amount: 5_814_000, status: 'SUCCESS' });
    expect((await lastEmail()).subject).toContain('đã được hủy');
  });

  it('khứ hồi hai hãng, một hãng lỗi: vé đã xuất được giữ, chỉ đặt lại chặng lỗi', async () => {
    const api = await app.newCustomer();
    const back = { ...VJ939, flightId: VJ939.flightId.replace('VJ939', 'VN311') };
    const held = await heldBooking(api, { flights: [VJ938, back] });
    await app.switchOn('ISSUE_FAILED');
    const { body: failed } = await pay(api, held);
    expect(failed.status).toBe('NEEDS_ACTION');
    expect(ticketsOf(failed)).toHaveLength(1);
    const { body } = await act(failed.code, 'rebook');
    expect(ticketsOf(body)).toHaveLength(2);
    expect(ticketsOf(body)).toContain(ticketsOf(failed)[0]);
    expect(body.segments[1].pnr).toBe(failed.segments[1].pnr);
  });

  it('TC13: yêu cầu hủy, nhân viên xác nhận, có email kết quả và ghế được trả', async () => {
    const api = await app.newCustomer();
    const booking = await draft(api);
    await seat(api, booking, 0, 0, '10A');
    await hold(api, booking);
    const { body: ticketed } = await pay(api, booking);
    expect((await requestCancel(ticketed)).body.status).toBe('CANCEL_REQUESTED');
    expect((await requestCancel(ticketed)).status).toBe(409);
    const { body } = await act(ticketed.code, 'confirm-cancel');
    expect(body.status).toBe('CANCELLED');
    expect(body.payments.at(-1)).toMatchObject({ type: 'REFUND', status: 'MANUAL' });
    expect((await lastEmail()).subject).toContain('đã được hủy');
    expect((await seat(api, await draft(api), 0, 0, '10A')).status).toBe(200);
  });

  it('TC19: nhân viên từ chối yêu cầu hủy, số vé giữ nguyên', async () => {
    const booking = await ticketedBooking(await app.newCustomer());
    await requestCancel(booking);
    const { body } = await act(booking.code, 'reject-cancel', 'Khách rút yêu cầu');
    expect(body.status).toBe('TICKETED');
    expect(ticketsOf(body)).toEqual(ticketsOf(booking));
  });

  it('từ chối thao tác không hợp lệ với trạng thái; nhắc thanh toán gửi email', async () => {
    const held = await heldBooking(await app.newCustomer());
    for (const action of ['rebook', 'refund', 'issue', 'confirm-cancel', 'reject-cancel']) {
      expect((await act(held.code, action)).body.code).toBe('INVALID_STATE');
    }
    expect((await act(held.code, 'constructor')).status).toBe(400);
    expect((await act(held.code, 'remind')).status).toBe(200);
    expect((await lastEmail()).subject).toContain('Nhắc thanh toán');
  });

  it('lọc theo trạng thái, tìm theo mã đơn và mã đặt chỗ', async () => {
    const held = await heldBooking(await app.newCustomer());
    const { body } = await staff.get('/admin/bookings?status=ON_HOLD');
    expect(body.items.every((b) => b.status === 'ON_HOLD')).toBe(true);
    expect(body.countByStatus.ON_HOLD).toBe(body.total);
    for (const q of [held.code, held.segments[0].pnr]) {
      expect((await staff.get(`/admin/bookings?q=${q}`)).body.items.map((b) => b.code)).toEqual([held.code]);
    }
    expect((await staff.get('/admin/bookings?q=%25')).body.items).toEqual([]);
  });
});

describe('UC12, UC13, UC14: cấu hình của quản lý', () => {
  it('TC14: đổi phí Vietjet Air thành 200.000 ₫, đơn cũ giữ phí cũ', async () => {
    const api = await app.newCustomer();
    const old = await heldBooking(api);
    expect((await manager.put('/admin/fees', { fees: { VJ: 200_000 } })).status).toBe(200);
    expect((await search()).find((f) => f.airlineCode === 'VJ').serviceFee).toBe(200_000);
    expect((await api.get(`/bookings/${old.id}`)).body.price.serviceFee).toBe(100_000);
    expect((await draft(api)).price.serviceFee).toBe(200_000);
    await manager.put('/admin/fees', { fees: { VJ: 100_000 } });
  });

  it.each([1500, -1000, 5_001_000, '100000', null])('phí %s không hợp lệ', async (amount) => {
    expect((await manager.put('/admin/fees', { fees: { VJ: amount } })).status).toBe(400);
  });

  it('TC16: tắt một hãng; thêm sân bay HND hai lần', async () => {
    const booking = await heldBooking(await app.newCustomer());
    await manager.put('/admin/airlines/VJ', { onSale: false });
    expect((await search()).some((f) => f.airlineCode === 'VJ')).toBe(false);
    const api = await app.newCustomer();
    expect((await api.post('/bookings', { flights: [VJ938], adults: 1 })).body.code).toBe('FARE_SOLD_OUT');
    // Đơn đã đặt của hãng bị tắt vẫn xử lý được.
    expect((await act(booking.code, 'remind')).status).toBe(200);
    await manager.put('/admin/airlines/VJ', { onSale: true });

    const hnd = { iata: 'hnd', name: 'Haneda', city: 'Tokyo', country: 'Nhật Bản', utcOffset: 9, role: 'DESTINATION' };
    expect((await manager.post('/admin/airports', hnd)).status).toBe(201);
    expect((await app.guest.get('/airports')).body.some((a) => a.iata === 'HND')).toBe(true);
    expect((await manager.post('/admin/airports', hnd)).body.code).toBe('DUPLICATE');
    const renamed = await manager.put('/admin/airports/HND', { ...hnd, name: 'Tokyo Haneda' });
    expect(renamed.body.find((a) => a.iata === 'HND').name).toBe('Tokyo Haneda');
  });

  it('TC17: khóa nhân viên đang đăng nhập; quản lý không tự khóa được mình', async () => {
    const created = await manager.post('/admin/staff', {
      fullName: 'Đỗ Mai', email: 'mai@14group.example', password: 'matkhau1', role: 'STAFF',
    });
    expect(created.status).toBe(201);
    expect(created.body).not.toHaveProperty('passwordHash');
    const { body } = await app.guest.post('/admin/login', { email: 'mai@14group.example', password: 'matkhau1' });
    const auth = { Authorization: `Bearer ${body.token}` };
    const asMai = async () => {
      const { default: request } = await import('supertest');
      const { createApp } = await import('../src/app.js');
      return request(createApp(app.container)).get('/api/admin/bookings').set(auth);
    };
    expect((await asMai()).status).toBe(200);
    await manager.patch(`/admin/staff/${created.body.id}`, { active: false });
    expect((await asMai()).status).toBe(401);
    expect((await app.guest.post('/admin/login', { email: 'mai@14group.example', password: 'matkhau1' })).status).toBe(403);

    const me = (await manager.get('/admin/me')).body;
    expect((await manager.patch(`/admin/staff/${me.id}`, { active: false })).status).toBe(403);
    expect((await manager.patch(`/admin/staff/${me.id}`, { role: 'STAFF' })).status).toBe(403);
  });

  it('nhân viên không vào được phần của quản lý; token khách không dùng được cho quản trị', async () => {
    expect((await staff.get('/admin/fees')).body.code).toBe('FORBIDDEN');
    expect((await staff.get('/admin/staff')).status).toBe(403);
    const customer = await app.customer();
    expect((await customer.get('/admin/bookings')).status).toBe(401);
    expect((await staff.get('/customers/me')).status).toBe(401);
  });
});
