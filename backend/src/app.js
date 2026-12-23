import { join } from 'node:path';
import express from 'express';
import { adminController } from './controllers/AdminController.js';
import { authController } from './controllers/AuthController.js';
import { bookingController } from './controllers/BookingController.js';
import { catalogController } from './controllers/CatalogController.js';
import { paymentController } from './controllers/PaymentController.js';
import { searchController } from './controllers/SearchController.js';
import { testSwitchController } from './controllers/TestSwitchController.js';
import { AppError } from './domain/errors.js';
import { requireCustomer, requireManager, requireStaff } from './middlewares/auth.js';
import { errorHandler, notFoundHandler } from './middlewares/errorHandler.js';

export function createApp(container) {
  const app = express();
  app.disable('x-powered-by');
  app.use(express.json({ limit: '100kb' }));
  app.use((req, _res, next) => {
    req.body ??= {};
    next();
  });

  const api = express.Router();
  api.param('id', (req, _res, next, value) => {
    if (!/^\d{1,15}$/.test(value)) throw new AppError('NOT_FOUND', 'Không tìm thấy dữ liệu yêu cầu.');
    req.params.id = Number(value);
    next();
  });

  const customer = requireCustomer(container);
  const search = searchController(container);
  const catalog = catalogController(container);
  const auth = authController(container);
  const booking = bookingController(container);
  const payment = paymentController(container);

  api.get('/config', catalog.getConfig);
  api.get('/airports', catalog.getAirports);
  api.get('/airlines', catalog.getAirlines);
  api.get('/flights', search.search);

  api.post('/auth/register', auth.register);
  api.post('/auth/login', auth.login);
  api.get('/customers/me', customer, auth.me);
  api.get('/customers/me/bookings', customer, booking.listMine);

  api.get('/bookings/lookup', booking.lookup);
  api.post('/bookings/:code/cancel-request', booking.requestCancel);
  api.post('/bookings', customer, booking.create);
  api.get('/bookings/:id', customer, booking.get);
  api.put('/bookings/:id/passengers', customer, booking.savePassengers);
  api.put('/bookings/:id/contact', customer, booking.setContact);
  api.put('/bookings/:id/seats', customer, booking.selectSeat);
  api.post('/bookings/:id/hold', customer, booking.hold);
  api.post('/bookings/:id/accept-price', customer, payment.acceptPrice);
  api.get('/segments/:id/seatmap', customer, booking.getSeatMap);
  api.post('/payments', customer, payment.pay);

  api.use('/admin', adminRoutes(container));
  if (container.config.testSwitches) {
    const test = testSwitchController(container);
    api.get('/test-switches', test.list);
    api.put('/test-switches/:name', test.set);
  }

  app.use('/api', api, notFoundHandler);
  if (container.config.staticDir) serveFrontend(app, container.config.staticDir);
  app.use(errorHandler);
  return app;
}

/** Phục vụ frontend/dist; mọi đường dẫn khác trả về index.html để React Router xử lý. */
function serveFrontend(app, dir) {
  app.use('/assets', express.static(join(dir, 'assets'), { immutable: true, maxAge: '1y' }), notFoundHandler);
  app.use(express.static(dir));
  app.get('/{*path}', (_req, res) => res.sendFile('index.html', { root: dir }));
}

function adminRoutes(container) {
  const admin = adminController(container);
  const router = express.Router();
  router.post('/login', admin.login);
  router.use(requireStaff(container));
  router.get('/me', admin.me);
  router.get('/bookings', admin.listBookings);
  router.get('/bookings/:code', admin.getBooking);
  router.post('/bookings/:code/:action', admin.performAction);

  router.use(requireManager);
  router.get('/fees', admin.listFees);
  router.put('/fees', admin.saveFees);
  router.put('/airlines/:code', admin.saveAirline);
  router.post('/airports', admin.createAirport);
  router.put('/airports/:iata', admin.updateAirport);
  router.get('/staff', admin.listStaff);
  router.post('/staff', admin.createStaff);
  router.patch('/staff/:id', (req, _res, next) => {
    req.params.id = Number(req.params.id);
    next();
  }, admin.updateStaff);
  return router;
}
