import bcrypt from 'bcryptjs';
import { DEFAULT_SERVICE_FEE } from '../domain/priceCalculator.js';
import { SEAT_COLUMNS, SEAT_ROWS } from '../domain/seatRules.js';
import { SWITCHES } from '../gateways/simulated/switches.js';

/** Mọi chuyến bay, giá và tài khoản dưới đây là dữ liệu mẫu. */
const AIRLINES = [
  ['VN', 'Vietnam Airlines', '738'],
  ['VJ', 'Vietjet Air', '978'],
  ['QH', 'Bamboo Airways', '926'],
  ['VU', 'Vietravel Airlines', '967'],
];

const AIRPORTS = [
  ['HAN', 'Nội Bài', 'Hà Nội', 'Việt Nam', 7, 'ORIGIN'],
  ['SGN', 'Tân Sơn Nhất', 'TP. Hồ Chí Minh', 'Việt Nam', 7, 'ORIGIN'],
  ['DAD', 'Đà Nẵng', 'Đà Nẵng', 'Việt Nam', 7, 'ORIGIN'],
  ['NRT', 'Narita', 'Tokyo', 'Nhật Bản', 9, 'DESTINATION'],
  ['ICN', 'Incheon', 'Seoul', 'Hàn Quốc', 9, 'DESTINATION'],
  ['TPE', 'Đào Viên', 'Đài Bắc', 'Đài Loan', 8, 'DESTINATION'],
  ['SIN', 'Changi', 'Singapore', 'Singapore', 8, 'DESTINATION'],
  ['BKK', 'Suvarnabhumi', 'Bangkok', 'Thái Lan', 7, 'DESTINATION'],
];

/** [đi, đến, phút bay, giá rẻ nhất]. Chiều về dùng cùng giá. */
const ROUTES = [
  ['HAN', 'NRT', 330, 4_464_000],
  ['HAN', 'ICN', 255, 3_348_000],
  ['HAN', 'TPE', 165, 2_604_000],
  ['HAN', 'SIN', 215, 2_232_000],
  ['HAN', 'BKK', 115, 1_488_000],
  ['SGN', 'NRT', 350, 4_836_000],
  ['SGN', 'ICN', 305, 3_720_000],
  ['SGN', 'TPE', 205, 2_976_000],
  ['SGN', 'SIN', 125, 1_860_000],
  ['SGN', 'BKK', 95, 1_302_000],
  ['DAD', 'NRT', 310, 4_650_000],
  ['DAD', 'ICN', 265, 3_162_000],
  ['DAD', 'TPE', 170, 2_790_000],
  ['DAD', 'SIN', 165, 2_418_000],
  ['DAD', 'BKK', 100, 1_674_000],
];

/** Mỗi tuyến có các chuyến theo mẫu này: [hãng, số hiệu gốc, tàu bay, giờ đi, giờ về, hệ số giá]. */
const PATTERNS = [
  ['VJ', 938, 'Airbus A321', '13:50', '08:30', 1],
  ['VJ', 932, 'Airbus A321', '06:40', '15:20', 13 / 12],
  ['VN', 310, 'Airbus A350-900', '00:20', '10:00', 1.34],
  ['VN', 384, 'Boeing 787-9', '09:15', '18:30', 1.42],
  ['QH', 412, 'Airbus A321neo', '10:35', '19:10', 1.18],
  ['VU', 902, 'Airbus A321', '16:05', '12:45', 1.12],
];

const QUOTA = {
  VJ: { SAVER: 24, FLEX: 20, BUSINESS: 9 },
  VN: { SAVER: 30, FLEX: 24, BUSINESS: 12 },
  QH: { SAVER: 18, FLEX: 18, BUSINESS: 9 },
  VU: { SAVER: 20, FLEX: 12, BUSINESS: 0 },
};

/** Ghế đã có người trên VJ 938 theo Hình 4.15. */
const VJ938_BLOCKED = ['1B', '2C', '3D', '4E', '5A', '5F', '7B', '8D', '11B', '12C', '14F', '15A', '15F', '17C', '18D'];

/** Ghế đã có người, cố định theo số hiệu chuyến để dữ liệu mẫu luôn giống nhau. */
function blockedSeats(flightNo) {
  if (flightNo === 'VJ 938') return VJ938_BLOCKED;
  let state = [...flightNo].reduce((h, c) => (h * 31 + c.charCodeAt(0)) >>> 0, 7);
  const seats = [];
  for (let row = 1; row <= SEAT_ROWS; row++) {
    for (const column of SEAT_COLUMNS) {
      state = (Math.imul(state, 1_103_515_245) + 12_345) >>> 0;
      if ((state >>> 16) % 100 < 18) seats.push(`${row}${column}`);
    }
  }
  return seats;
}

function buildFlights() {
  const offsets = Object.fromEntries(AIRPORTS.map((a) => [a[0], a[4]]));
  const flights = [];
  ROUTES.forEach(([from, to, duration, base], routeIndex) => {
    PATTERNS.forEach(([airline, number, aircraft, out, back, factor], i) => {
      // Hai hãng nhỏ không khai thác mọi tuyến.
      if (airline === 'VU' && routeIndex % 3 !== 0) return;
      if (airline === 'QH' && routeIndex % 4 === 3) return;
      const no = number + routeIndex * 20;
      const fare = Math.round((base * factor) / 1000) * 1000;
      const add = (flightNumber, a, b, time) => {
        const flightNo = `${airline} ${flightNumber}`;
        flights.push([
          flightNo, airline, a, b, aircraft, time, duration, offsets[a], fare,
          JSON.stringify(QUOTA[airline]), JSON.stringify(blockedSeats(flightNo)),
        ]);
      };
      add(no, from, to, out);
      add(no + 1, to, from, back);
    });
  });
  return flights;
}

export const SAMPLE_ACCOUNTS = Object.freeze({
  customer: { fullName: 'Nguyễn Văn An', email: 'an@example.com', phone: '0912345678', password: 'khach123' },
  staff: { fullName: 'Lê Thị Hoa', email: 'nhanvien@14group.example', password: 'nhanvien123', role: 'STAFF' },
  manager: { fullName: 'Phạm Minh Quân', email: 'quanly@14group.example', password: 'quanly123', role: 'MANAGER' },
});

/** passwords: {staff, manager} thay mật khẩu mẫu của tài khoản quản trị. */
export async function seed(conn, { bcryptRounds, passwords = {} }) {
  const now = new Date();
  const hash = (password) => bcrypt.hash(password, bcryptRounds);
  const { customer, staff, manager } = SAMPLE_ACCOUNTS;

  await conn.query('INSERT INTO airline (code, name, ticket_prefix) VALUES ?', [AIRLINES]);
  await conn.query('INSERT INTO service_fee (airline_code, amount_per_pax, updated_at) VALUES ?', [
    AIRLINES.map(([code]) => [code, DEFAULT_SERVICE_FEE, now]),
  ]);
  await conn.query('INSERT INTO airport (iata, name, city, country, utc_offset, role) VALUES ?', [AIRPORTS]);
  await conn.query(
    'INSERT INTO customer_account (full_name, email, phone, password_hash, created_at) VALUES (?)',
    [[customer.fullName, customer.email, customer.phone, await hash(customer.password), now]],
  );
  for (const [key, account] of Object.entries({ staff, manager })) {
    await conn.query(
      'INSERT INTO staff_account (full_name, email, password_hash, role, created_at) VALUES (?)',
      [[account.fullName, account.email, await hash(passwords[key] || account.password), account.role, now]],
    );
  }
  await conn.query(
    `INSERT INTO sim_flight (flight_no, airline_code, from_iata, to_iata, aircraft, depart_time,
       duration_min, from_offset, base_fare, quota, blocked_seats) VALUES ?`,
    [buildFlights()],
  );
  await conn.query('INSERT INTO sim_switch (name) VALUES ?', [Object.keys(SWITCHES).map((name) => [name])]);
}
