-- Chú thích /*T!...*/ chỉ có tác dụng trên TiDB (id tăng liên tục như MySQL); MySQL bỏ qua.
-- 12 bảng của đại lý (Hình 4.3)
CREATE TABLE IF NOT EXISTS airline (
  code CHAR(2) PRIMARY KEY,
  name VARCHAR(100) NOT NULL,
  ticket_prefix CHAR(3) NOT NULL,
  on_sale BOOLEAN NOT NULL DEFAULT TRUE
);

CREATE TABLE IF NOT EXISTS airport (
  iata CHAR(3) PRIMARY KEY,
  name VARCHAR(100) NOT NULL,
  city VARCHAR(100) NOT NULL,
  country VARCHAR(100) NOT NULL,
  utc_offset DECIMAL(3,1) NOT NULL,
  role ENUM('ORIGIN','DESTINATION') NOT NULL
);

CREATE TABLE IF NOT EXISTS service_fee (
  airline_code CHAR(2) PRIMARY KEY,
  amount_per_pax BIGINT NOT NULL,
  updated_at DATETIME NOT NULL,
  FOREIGN KEY (airline_code) REFERENCES airline(code)
);

CREATE TABLE IF NOT EXISTS customer_account (
  id BIGINT AUTO_INCREMENT PRIMARY KEY,
  full_name VARCHAR(100) NOT NULL,
  email VARCHAR(120) NOT NULL UNIQUE,
  phone VARCHAR(20) NOT NULL,
  password_hash VARCHAR(100) NOT NULL,
  active BOOLEAN NOT NULL DEFAULT TRUE,
  created_at DATETIME NOT NULL
) /*T![auto_id_cache] AUTO_ID_CACHE 1 */;

CREATE TABLE IF NOT EXISTS staff_account (
  id BIGINT AUTO_INCREMENT PRIMARY KEY,
  full_name VARCHAR(100) NOT NULL,
  email VARCHAR(120) NOT NULL UNIQUE,
  password_hash VARCHAR(100) NOT NULL,
  role ENUM('STAFF','MANAGER') NOT NULL,
  active BOOLEAN NOT NULL DEFAULT TRUE,
  created_at DATETIME NOT NULL
) /*T![auto_id_cache] AUTO_ID_CACHE 1 */;

CREATE TABLE IF NOT EXISTS booking (
  id BIGINT AUTO_INCREMENT PRIMARY KEY,
  code VARCHAR(20) NULL UNIQUE,
  customer_id BIGINT NOT NULL,
  trip_type ENUM('ONE_WAY','ROUND_TRIP') NOT NULL,
  adults TINYINT NOT NULL,
  children TINYINT NOT NULL,
  infants TINYINT NOT NULL,
  status ENUM('DRAFT','ON_HOLD','PAID','TICKETED','NEEDS_ACTION','CANCEL_REQUESTED','CANCELLED','EXPIRED') NOT NULL,
  hold_until DATETIME NULL,
  contact_email VARCHAR(120) NULL,
  contact_phone VARCHAR(20) NULL,
  total BIGINT NOT NULL,
  price_lines JSON NOT NULL,
  pending_total BIGINT NULL,
  pending_price_lines JSON NULL,
  created_at DATETIME NOT NULL,
  updated_at DATETIME NOT NULL,
  FOREIGN KEY (customer_id) REFERENCES customer_account(id),
  INDEX idx_booking_customer (customer_id, status),
  INDEX idx_booking_status (status, hold_until)
) /*T![auto_id_cache] AUTO_ID_CACHE 1 */;

CREATE TABLE IF NOT EXISTS booking_segment (
  id BIGINT AUTO_INCREMENT PRIMARY KEY,
  booking_id BIGINT NOT NULL,
  seq TINYINT NOT NULL,
  direction ENUM('OUTBOUND','INBOUND') NOT NULL,
  airline_code CHAR(2) NOT NULL,
  pnr CHAR(6) NULL,
  flight_no VARCHAR(8) NOT NULL,
  aircraft VARCHAR(40) NOT NULL,
  from_iata CHAR(3) NOT NULL,
  to_iata CHAR(3) NOT NULL,
  flight_date DATE NOT NULL,
  depart_time CHAR(5) NOT NULL,
  arrive_time CHAR(5) NOT NULL,
  arrive_day_offset TINYINT NOT NULL,
  duration_min SMALLINT NOT NULL,
  depart_at_utc DATETIME NOT NULL,
  fare_class VARCHAR(12) NOT NULL,
  adult_fare BIGINT NOT NULL,
  service_fee BIGINT NOT NULL,
  free_seat BOOLEAN NOT NULL,
  UNIQUE (booking_id, seq),
  FOREIGN KEY (booking_id) REFERENCES booking(id) ON DELETE CASCADE,
  FOREIGN KEY (airline_code) REFERENCES airline(code),
  FOREIGN KEY (from_iata) REFERENCES airport(iata),
  FOREIGN KEY (to_iata) REFERENCES airport(iata)
) /*T![auto_id_cache] AUTO_ID_CACHE 1 */;

CREATE TABLE IF NOT EXISTS passenger (
  id BIGINT AUTO_INCREMENT PRIMARY KEY,
  booking_id BIGINT NOT NULL,
  seq TINYINT NOT NULL,
  pax_type ENUM('ADT','CHD','INF') NOT NULL,
  last_name VARCHAR(50) NOT NULL,
  first_name VARCHAR(50) NOT NULL,
  gender ENUM('M','F') NOT NULL,
  dob DATE NOT NULL,
  nationality CHAR(2) NOT NULL,
  passport_no VARCHAR(9) NOT NULL,
  passport_expiry DATE NOT NULL,
  infant_of_seq TINYINT NULL,
  need_assistance BOOLEAN NOT NULL DEFAULT FALSE,
  UNIQUE (booking_id, seq),
  FOREIGN KEY (booking_id) REFERENCES booking(id) ON DELETE CASCADE
) /*T![auto_id_cache] AUTO_ID_CACHE 1 */;

CREATE TABLE IF NOT EXISTS seat_assignment (
  id BIGINT AUTO_INCREMENT PRIMARY KEY,
  passenger_id BIGINT NOT NULL,
  segment_id BIGINT NOT NULL,
  seat_no VARCHAR(3) NOT NULL,
  seat_type VARCHAR(10) NOT NULL,
  price BIGINT NOT NULL,
  UNIQUE (segment_id, seat_no),
  UNIQUE (segment_id, passenger_id),
  FOREIGN KEY (passenger_id) REFERENCES passenger(id) ON DELETE CASCADE,
  FOREIGN KEY (segment_id) REFERENCES booking_segment(id) ON DELETE CASCADE
) /*T![auto_id_cache] AUTO_ID_CACHE 1 */;

CREATE TABLE IF NOT EXISTS payment (
  id BIGINT AUTO_INCREMENT PRIMARY KEY,
  booking_id BIGINT NOT NULL,
  transaction_id VARCHAR(40) NOT NULL UNIQUE,
  type ENUM('CHARGE','REFUND') NOT NULL,
  amount BIGINT NOT NULL,
  method VARCHAR(10) NOT NULL,
  status ENUM('SUCCESS','FAILED','MANUAL') NOT NULL,
  note VARCHAR(255) NULL,
  paid_at DATETIME NOT NULL,
  FOREIGN KEY (booking_id) REFERENCES booking(id) ON DELETE CASCADE
) /*T![auto_id_cache] AUTO_ID_CACHE 1 */;

CREATE TABLE IF NOT EXISTS ticket (
  id BIGINT AUTO_INCREMENT PRIMARY KEY,
  passenger_id BIGINT NOT NULL,
  segment_id BIGINT NOT NULL,
  ticket_no VARCHAR(14) NOT NULL UNIQUE,
  issued_at DATETIME NOT NULL,
  UNIQUE (segment_id, passenger_id),
  FOREIGN KEY (passenger_id) REFERENCES passenger(id) ON DELETE CASCADE,
  FOREIGN KEY (segment_id) REFERENCES booking_segment(id) ON DELETE CASCADE
) /*T![auto_id_cache] AUTO_ID_CACHE 1 */;

CREATE TABLE IF NOT EXISTS booking_log (
  id BIGINT AUTO_INCREMENT PRIMARY KEY,
  booking_id BIGINT NOT NULL,
  staff_id BIGINT NULL,
  actor_type ENUM('CUSTOMER','STAFF','SYSTEM') NOT NULL,
  from_status VARCHAR(20) NULL,
  to_status VARCHAR(20) NULL,
  action VARCHAR(100) NOT NULL,
  note VARCHAR(500) NULL,
  created_at DATETIME NOT NULL,
  FOREIGN KEY (booking_id) REFERENCES booking(id) ON DELETE CASCADE,
  FOREIGN KEY (staff_id) REFERENCES staff_account(id)
) /*T![auto_id_cache] AUTO_ID_CACHE 1 */;

-- 5 bảng của hệ thống giả lập (Hình 5.2). Không có khóa ngoại sang bảng của đại lý.
CREATE TABLE IF NOT EXISTS sim_flight (
  flight_no VARCHAR(8) PRIMARY KEY,
  airline_code CHAR(2) NOT NULL,
  from_iata CHAR(3) NOT NULL,
  to_iata CHAR(3) NOT NULL,
  aircraft VARCHAR(40) NOT NULL,
  depart_time CHAR(5) NOT NULL,
  duration_min SMALLINT NOT NULL,
  from_offset DECIMAL(3,1) NOT NULL,
  base_fare BIGINT NOT NULL,
  quota JSON NOT NULL,
  blocked_seats JSON NOT NULL,
  INDEX idx_sim_route (airline_code, from_iata, to_iata)
);

CREATE TABLE IF NOT EXISTS sim_hold (
  pnr CHAR(6) PRIMARY KEY,
  airline_code CHAR(2) NOT NULL,
  status ENUM('HELD','ISSUED','CANCELLED') NOT NULL,
  hold_until DATETIME NOT NULL,
  fare_total BIGINT NOT NULL,
  segments JSON NOT NULL
);

CREATE TABLE IF NOT EXISTS sim_seat (
  flight_no VARCHAR(8) NOT NULL,
  flight_date DATE NOT NULL,
  seat_no VARCHAR(3) NOT NULL,
  pnr CHAR(6) NULL,
  PRIMARY KEY (flight_no, flight_date, seat_no),
  INDEX idx_sim_seat_pnr (pnr)
);

CREATE TABLE IF NOT EXISTS sim_email (
  id BIGINT AUTO_INCREMENT PRIMARY KEY,
  recipient VARCHAR(120) NOT NULL,
  subject VARCHAR(200) NOT NULL,
  body TEXT NOT NULL,
  sent_at DATETIME NOT NULL
) /*T![auto_id_cache] AUTO_ID_CACHE 1 */;

CREATE TABLE IF NOT EXISTS sim_switch (
  name VARCHAR(30) PRIMARY KEY,
  enabled BOOLEAN NOT NULL DEFAULT FALSE
);
