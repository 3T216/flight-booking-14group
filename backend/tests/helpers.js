import { randomBytes } from 'node:crypto';
import request from 'supertest';
import { inject } from 'vitest';
import { createApp } from '../src/app.js';
import { createContainer } from '../src/container.js';
import { createConnection } from '../src/db/pool.js';
import { SAMPLE_ACCOUNTS } from '../src/db/seed.js';
import { setupDatabase } from '../src/db/setup.js';
import { addDays, addMonths, localDate } from '../src/domain/flightTime.js';

/** Ứng dụng thật trên MySQL thật, CSDL riêng, đồng hồ tua được. */
export async function createTestApp() {
  const db = { ...inject('db'), database: `test_${randomBytes(6).toString('hex')}` };
  await setupDatabase(db, { bcryptRounds: 4 });
  let skewMs = 0;
  const container = createContainer({
    clock: () => new Date(Date.now() + skewMs),
    config: {
      db, jwtSecret: 'test-secret', jwtExpiresIn: '8h', bcryptRounds: 4, airlineTimeoutMs: 5000, testSwitches: true,
    },
  });
  const http = request(createApp(container));

  const call = (token) => {
    const send = (method) => async (path, body) => {
      const req = http[method](`/api${path}`);
      if (token) req.set('Authorization', `Bearer ${token}`);
      return body === undefined ? req : req.send(body);
    };
    return { get: send('get'), post: send('post'), put: send('put'), patch: send('patch') };
  };

  const login = async (path, { email, password }) => {
    const res = await call().post(path, { email, password });
    if (res.status !== 200) throw new Error(`Đăng nhập lỗi: ${JSON.stringify(res.body)}`);
    return call(res.body.token);
  };

  let customers = 0;
  return {
    container,
    guest: call(),
    customer: () => login('/auth/login', SAMPLE_ACCOUNTS.customer),
    staff: () => login('/admin/login', SAMPLE_ACCOUNTS.staff),
    manager: () => login('/admin/login', SAMPLE_ACCOUNTS.manager),
    async newCustomer() {
      const res = await call().post('/auth/register', {
        fullName: 'Khách Thử', email: `khach${++customers}@example.com`, phone: '0987654321', password: 'matkhau1',
      });
      return call(res.body.token);
    },
    switchOn: (name) => container.switches.set(name, true),
    switchOff: (name) => container.switches.set(name, false),
    skipMinutes: (minutes) => { skewMs += minutes * 60_000; },
    async close() {
      await container.close();
      const conn = await createConnection(inject('db'));
      await conn.query(`DROP DATABASE ${db.database}`);
      await conn.end();
    },
  };
}

export const TODAY = localDate(new Date(), 7);
export const DEPART = addDays(TODAY, 14);
export const RETURN = addDays(TODAY, 21);
export const EMAIL = 'lienhe@example.com';

const DOB = { ADT: addMonths(TODAY, -30 * 12), CHD: addMonths(TODAY, -7 * 12), INF: addMonths(TODAY, -8) };

export const pax = (type = 'ADT', extra = {}) => ({
  lastName: 'Nguyễn',
  firstName: 'Văn An',
  gender: 'M',
  dob: DOB[type],
  nationality: 'VN',
  passportNo: `C${randomBytes(4).readUInt32BE() % 9_000_000 + 1_000_000}`,
  passportExpiry: addMonths(TODAY, 60),
  ...extra,
});

export const VJ938 = { flightId: `VJ938-HAN-NRT-${DEPART}`, fareId: 'SAVER' };
export const VJ939 = { flightId: `VJ939-NRT-HAN-${RETURN}`, fareId: 'SAVER' };

/** Tạo đơn nháp đã đủ hành khách và liên hệ. people: mảng [loại, thông tin thêm]. */
export async function draft(api, { flights = [VJ938], people = [['ADT']] } = {}) {
  const count = (type) => people.filter(([t]) => t === type).length;
  const created = await api.post('/bookings', {
    flights, adults: count('ADT'), children: count('CHD'), infants: count('INF'),
  });
  if (created.status !== 201) throw new Error(`Tạo đơn lỗi: ${JSON.stringify(created.body)}`);
  const { id } = created.body;
  const saved = await api.put(`/bookings/${id}/passengers`, { passengers: people.map(([t, extra]) => pax(t, extra)) });
  if (saved.status !== 200) throw new Error(`Lưu hành khách lỗi: ${JSON.stringify(saved.body)}`);
  const contact = await api.put(`/bookings/${id}/contact`, { email: EMAIL, phone: '0912345678' });
  return contact.body;
}

export const seat = (api, booking, paxIndex, segIndex, seatNo) =>
  api.put(`/bookings/${booking.id}/seats`, {
    passengerId: booking.passengers[paxIndex].id, segmentId: booking.segments[segIndex].id, seatNo,
  });

export const hold = (api, booking) => api.post(`/bookings/${booking.id}/hold`);
export const pay = (api, booking) => api.post('/payments', { bookingId: booking.id, method: 'CARD', acceptedTerms: true });

/** Đi thẳng tới đơn đang giữ chỗ. */
export async function heldBooking(api, options) {
  const res = await hold(api, await draft(api, options));
  if (res.status !== 200) throw new Error(`Giữ chỗ lỗi: ${JSON.stringify(res.body)}`);
  return res.body;
}

export const ticketsOf = (booking) => booking.passengers.flatMap((p) => Object.values(p.tickets));
