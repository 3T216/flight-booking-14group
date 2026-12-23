import { bookingDto } from './dto.js';

export const adminController = ({ adminService }) => ({
  async login(req, res) {
    res.json(await adminService.login(req.body.email, req.body.password));
  },
  me(req, res) {
    res.json(req.staff);
  },
  async listBookings(req, res) {
    const { status, q, page } = req.query;
    const result = await adminService.listBookings({ status, q, page: page === undefined ? 1 : Number(page) });
    res.json({ ...result, items: result.items.map((b) => bookingDto(b, 'staff')) });
  },
  async getBooking(req, res) {
    res.json(bookingDto(await adminService.getBookingDetail(req.params.code), 'staff'));
  },
  async performAction(req, res) {
    const { code, action } = req.params;
    res.json(bookingDto(await adminService.performAction(req.staff, code, action, req.body.note), 'staff'));
  },
  async listFees(_req, res) {
    res.json(await adminService.listFees());
  },
  async saveFees(req, res) {
    res.json(await adminService.saveServiceFees(req.body.fees));
  },
  async saveAirline(req, res) {
    res.json(await adminService.setAirlineEnabled(req.params.code, req.body.onSale));
  },
  async createAirport(req, res) {
    res.status(201).json(await adminService.saveAirport(req.body, { isNew: true }));
  },
  async updateAirport(req, res) {
    res.json(await adminService.saveAirport({ ...req.body, iata: req.params.iata }, { isNew: false }));
  },
  async listStaff(_req, res) {
    res.json(await adminService.listStaff());
  },
  async createStaff(req, res) {
    res.status(201).json(await adminService.createStaff(req.body));
  },
  async updateStaff(req, res) {
    res.json(await adminService.updateStaff(req.staff, req.params.id, req.body));
  },
});
