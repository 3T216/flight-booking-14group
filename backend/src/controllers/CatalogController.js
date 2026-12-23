import { FARE_CLASSES } from '../domain/fareClasses.js';
import { FARE_RATIO, TAX } from '../domain/priceCalculator.js';
import { CANCEL_REASONS, HOLD_LIMIT, HOLD_MINUTES } from '../services/BookingService.js';
import { PAYMENT_METHODS } from '../services/PaymentService.js';

export const catalogController = ({ searchService, config }) => ({
  getConfig(_req, res) {
    res.json({
      holdMinutes: HOLD_MINUTES,
      holdLimit: HOLD_LIMIT,
      fareClasses: Object.values(FARE_CLASSES),
      fareRatio: FARE_RATIO,
      tax: TAX,
      paymentMethods: PAYMENT_METHODS,
      cancelReasons: CANCEL_REASONS,
      testSwitches: config.testSwitches,
    });
  },
  async getAirports(_req, res) {
    res.json(await searchService.getAirports());
  },
  async getAirlines(_req, res) {
    res.json(await searchService.getAirlines());
  },
});
