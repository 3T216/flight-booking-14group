import { config as defaultConfig } from './config.js';
import { createDb, createPool } from './db/pool.js';
import { TimeLimitedAirlineGateway } from './gateways/AirlineGateway.js';
import { BambooAdapter, VietjetAdapter, VietnamAirlinesAdapter, VietravelAdapter } from './gateways/simulated/adapters.js';
import { SimulatedNotificationService } from './gateways/simulated/SimulatedNotificationService.js';
import { SimulatedPaymentGateway } from './gateways/simulated/SimulatedPaymentGateway.js';
import { TestSwitches } from './gateways/simulated/switches.js';
import { BookingRepository } from './repositories/BookingRepository.js';
import { AirlineRepository, AirportRepository, FeeRepository } from './repositories/CatalogRepositories.js';
import { CustomerRepository } from './repositories/CustomerRepository.js';
import { StaffRepository } from './repositories/StaffRepository.js';
import { AdminService } from './services/AdminService.js';
import { BookingService } from './services/BookingService.js';
import { CustomerService } from './services/CustomerService.js';
import { PaymentService } from './services/PaymentService.js';
import { SearchService } from './services/SearchService.js';
import { SeatService } from './services/SeatService.js';
import { TicketService } from './services/TicketService.js';
import { TokenService } from './services/TokenService.js';

/** Lắp ráp các lớp (Dependency Injection). Đổi sang hãng, cổng thanh toán, email thật tại đây. */
export function createContainer({ config = defaultConfig, clock = () => new Date() } = {}) {
  const pool = createPool(config.db);
  // Hệ thống giả lập dùng pool riêng: giao dịch của đại lý chờ hãng mà không tranh kết nối với chính nó.
  const simPool = createPool(config.db);
  const db = createDb(pool);
  const simDb = createDb(simPool, { retryDeadlock: true });

  const bookings = new BookingRepository(db);
  const customers = new CustomerRepository(db);
  const staff = new StaffRepository(db);
  const airlines = new AirlineRepository(db);
  const airports = new AirportRepository(db);
  const fees = new FeeRepository(db);

  const switches = new TestSwitches(simDb);
  const simulated = { db: simDb, switches, clock };
  const gateways = Object.fromEntries(
    [VietnamAirlinesAdapter, VietjetAdapter, BambooAdapter, VietravelAdapter].map((Adapter) => {
      const adapter = new Adapter(simulated);
      return [adapter.code, new TimeLimitedAirlineGateway(adapter, config.airlineTimeoutMs)];
    }),
  );
  const paymentGateway = new SimulatedPaymentGateway(simulated);
  const notifications = new SimulatedNotificationService(simulated);

  const tokens = new TokenService(config);
  const customerService = new CustomerService({ customers, tokens, clock });
  const searchService = new SearchService({ airlines, airports, fees, gateways, clock });
  const bookingService = new BookingService({ bookings, searchService, gateways, clock });
  const seatService = new SeatService({ bookings, bookingService, gateways });
  const ticketService = new TicketService({ bookings, gateways, notifications, clock });
  const paymentService = new PaymentService({ bookings, bookingService, ticketService, gateways, paymentGateway, clock });
  const adminService = new AdminService({
    bookings, staff, airlines, airports, fees, bookingService, ticketService, tokens, gateways, paymentGateway, notifications, clock,
  });

  return {
    config, db, switches, notifications,
    customerService, searchService, bookingService, seatService, ticketService, paymentService, adminService,
    close: () => Promise.all([pool.end(), simPool.end()]),
  };
}
