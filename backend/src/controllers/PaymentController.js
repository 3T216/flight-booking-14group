import { validationError } from '../domain/errors.js';
import { bookingDto } from './dto.js';

export const paymentController = ({ paymentService }) => ({
  async pay(req, res) {
    const { bookingId, method, acceptedTerms } = req.body;
    if (!Number.isSafeInteger(bookingId)) throw validationError('Thiếu mã đơn cần thanh toán.');
    res.json(bookingDto(await paymentService.confirmPayment(req.customer.id, bookingId, { method, acceptedTerms })));
  },
  async acceptPrice(req, res) {
    res.json(bookingDto(await paymentService.acceptNewPrice(req.customer.id, req.params.id, req.body.newTotal)));
  },
});
