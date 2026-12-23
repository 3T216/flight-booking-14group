import { bookingDto } from './dto.js';

export const bookingController = ({ bookingService, seatService }) => ({
  async create(req, res) {
    res.status(201).json(bookingDto(await bookingService.createDraft(req.customer.id, req.body)));
  },
  async get(req, res) {
    res.json(bookingDto(await bookingService.getOwned(req.customer.id, req.params.id)));
  },
  async savePassengers(req, res) {
    res.json(bookingDto(await bookingService.savePassengers(req.customer.id, req.params.id, req.body.passengers)));
  },
  async setContact(req, res) {
    res.json(bookingDto(await bookingService.setContact(req.customer.id, req.params.id, req.body)));
  },
  async getSeatMap(req, res) {
    res.json(await seatService.getSeatMap(req.customer.id, req.params.id));
  },
  async selectSeat(req, res) {
    const { passengerId, segmentId, seatNo = null } = req.body;
    res.json(bookingDto(await seatService.selectSeat(req.customer.id, req.params.id, { passengerId, segmentId, seatNo })));
  },
  async hold(req, res) {
    res.json(bookingDto(await bookingService.holdBooking(req.customer.id, req.params.id)));
  },
  async lookup(req, res) {
    res.json(bookingDto(await bookingService.lookup(req.query.code, req.query.email), 'lookup'));
  },
  async listMine(req, res) {
    const { bookings, ...rest } = await bookingService.listByCustomer(req.customer.id);
    res.json({ ...rest, bookings: bookings.map((b) => bookingDto(b)) });
  },
  async requestCancel(req, res) {
    const { email, reason, note } = req.body;
    res.json(bookingDto(await bookingService.requestCancel(req.params.code, email, { reason, note }), 'lookup'));
  },
});
