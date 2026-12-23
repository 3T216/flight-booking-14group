import { randomUUID } from 'node:crypto';
import { assertStatus, STATUS } from '../domain/bookingStatus.js';
import { AppError, validationError } from '../domain/errors.js';
import { changeStatus, groupByAirline, releaseQuietly } from './bookingWorkflow.js';
import { accountChecks, cleanEmail, cleanText, requireValid } from './validators.js';

const PAGE_SIZE = 20;
const MAX_FEE = 5_000_000;
const ROLES = ['STAFF', 'MANAGER'];
const publicStaff = ({ passwordHash, ...staff }) => staff;

export class AdminService {
  constructor({ bookings, staff, airlines, airports, fees, bookingService, ticketService, tokens, gateways, paymentGateway, notifications, clock }) {
    Object.assign(this, {
      bookings, staff, airlines, airports, fees, bookingService, ticketService, tokens, gateways, paymentGateway, notifications, clock,
    });
    this.actions = {
      rebook: this.rebookAndIssue,
      refund: this.cancelAndRefund,
      issue: this.issue,
      remind: this.remind,
      'confirm-cancel': this.confirmCancel,
      'reject-cancel': this.rejectCancel,
    };
  }

  async login(email, password) {
    const staff = await this.staff.findByEmail(cleanEmail(email));
    if (!(await this.tokens.verify(password, staff?.passwordHash))) {
      throw new AppError('UNAUTHORIZED', 'Email hoặc mật khẩu không đúng.');
    }
    if (!staff.active) throw new AppError('FORBIDDEN', 'Tài khoản đã bị khóa. Vui lòng liên hệ quản lý.');
    return { token: this.tokens.sign('staff', staff.id), staff: publicStaff(staff) };
  }

  /** Đọc lại tài khoản ở mỗi yêu cầu để khóa hay đổi vai trò có hiệu lực ngay. */
  async requireStaff(token) {
    const staff = await this.staff.findById(this.tokens.read('staff', token));
    if (!staff?.active) throw new AppError('UNAUTHORIZED', 'Tài khoản đã bị khóa hoặc phiên đã hết hạn.');
    return publicStaff(staff);
  }

  // ----- UC11: quản lý đơn -----

  async listBookings({ status, q, page = 1 }) {
    if (status && !Object.hasOwn(STATUS, status)) throw validationError('Trạng thái lọc không hợp lệ.');
    const current = Number.isInteger(page) && page > 0 ? page : 1;
    const result = await this.bookings.page({ status, q: cleanText(q), page: current, pageSize: PAGE_SIZE });
    return { ...result, page: current, pageSize: PAGE_SIZE };
  }

  async getBookingDetail(code) {
    const booking = await this.bookings.findByCode(code);
    if (!booking) throw new AppError('NOT_FOUND', `Không tìm thấy đơn ${code}.`);
    return booking;
  }

  async performAction(staff, code, action, note) {
    if (!Object.hasOwn(this.actions, action)) throw validationError('Thao tác không được hỗ trợ.');
    const { id } = await this.getBookingDetail(code);
    await this.actions[action].call(this, id, { type: 'STAFF', staffId: staff.id }, cleanText(note) || null);
    return this.getBookingDetail(code);
  }

  /** CO9 */
  rebookAndIssue(id, actor, note) {
    return this.ticketService.rebookAndIssue(id, actor, note);
  }

  issue(id, actor) {
    return this.ticketService.issueTicket(id, actor);
  }

  async remind(id, actor) {
    await this.bookingService.expireIfOverdue(id);
    const booking = await this.bookings.findById(id);
    assertStatus(booking, STATUS.ON_HOLD);
    await this.notifications.sendPaymentReminder(booking.contactEmail, booking);
    await this.bookings.addLog(id, { actor, action: 'Gửi email nhắc thanh toán', now: this.clock() });
  }

  /** CO9: hãng không xuất được vé nên hoàn đủ số tiền đã thu. */
  async cancelAndRefund(id, actor, note) {
    await this.#cancel(id, STATUS.NEEDS_ACTION, async (booking, charge, conn) => {
      const refund = await this.paymentGateway.refund(charge.transactionId, charge.amount);
      if (refund.status !== 'SUCCESS') throw new AppError('PAYMENT_FAILED', 'Cổng thanh toán chưa hoàn được tiền. Vui lòng thử lại.');
      const now = this.clock();
      await this.bookings.addPayment(id, {
        ...refund, type: 'REFUND', amount: charge.amount, method: charge.method, note: 'Hoàn đủ do hãng không xuất được vé', paidAt: now,
      }, conn);
      await changeStatus(this.bookings, booking, STATUS.CANCELLED, { actor, action: 'Hủy và hoàn tiền', note, now }, conn);
    });
  }

  /** CO9: số tiền hoàn do nhân viên xác định theo điều kiện hạng giá, nên ghi khoản hoàn chờ xử lý (QT09). */
  async confirmCancel(id, actor, note) {
    await this.#cancel(id, STATUS.CANCEL_REQUESTED, async (booking, charge, conn) => {
      const now = this.clock();
      await this.bookings.addPayment(id, {
        transactionId: `MAN${randomUUID().replaceAll('-', '')}`,
        type: 'REFUND',
        amount: 0,
        method: charge.method,
        status: 'MANUAL',
        note: 'Hoàn tiền theo điều kiện hạng giá, chờ xác định số tiền',
        paidAt: now,
      }, conn);
      await changeStatus(this.bookings, booking, STATUS.CANCELLED, { actor, action: 'Xác nhận hủy', note, now }, conn);
    });
  }

  async rejectCancel(id, actor, note) {
    await this.bookings.tx(async (conn) => {
      const booking = await this.bookings.lockById(id, conn);
      assertStatus(booking, STATUS.CANCEL_REQUESTED);
      await changeStatus(this.bookings, booking, STATUS.TICKETED, {
        actor, action: 'Từ chối hủy, giữ vé', note, now: this.clock(),
      }, conn);
    });
    await this.#sendCancelResult(id, false);
  }

  async #cancel(id, requiredStatus, settle) {
    await this.bookings.tx(async (conn) => {
      const booking = await this.bookings.lockById(id, conn);
      assertStatus(booking, requiredStatus);
      const charge = booking.payments.find((p) => p.type === 'CHARGE' && p.status === 'SUCCESS');
      const groups = groupByAirline(booking.segments);
      if (requiredStatus === STATUS.CANCEL_REQUESTED) {
        // Vé đang có hiệu lực: hãng phải xác nhận hủy thì đơn mới được hủy.
        for (const g of groups) await this.gateways[g.airlineCode].cancel(g.pnr);
      } else {
        for (const g of groups) await releaseQuietly(this.gateways[g.airlineCode], g.pnr);
      }
      await settle(booking, charge, conn);
    });
    await this.#sendCancelResult(id, true);
  }

  async #sendCancelResult(id, accepted) {
    const booking = await this.bookings.findById(id);
    try {
      await this.notifications.sendCancelResult(booking.contactEmail, booking, accepted);
    } catch (error) {
      console.warn(`Không gửi được email kết quả hủy của đơn ${booking.code}: ${error.message}`);
    }
  }

  // ----- UC12: phí dịch vụ -----

  listFees() {
    return this.fees.list();
  }

  /** CO11 saveServiceFees */
  async saveServiceFees(fees) {
    const known = new Set((await this.fees.list()).map((f) => f.airlineCode));
    const entries = Object.entries(fees ?? {});
    if (entries.length === 0) throw validationError('Chưa có mức phí nào để lưu.');
    requireValid(entries.flatMap(([code, amount]) => [
      [known.has(code), code, `Không có hãng ${code}.`],
      [
        Number.isInteger(amount) && amount >= 0 && amount <= MAX_FEE && amount % 1000 === 0,
        code,
        'Phí phải là bội số của 1.000 ₫, từ 0 đến 5.000.000 ₫.',
      ],
    ]));
    await this.fees.saveAll(fees, this.clock());
    return this.fees.list();
  }

  // ----- UC13: hãng và sân bay -----

  /** CO12 setAirlineEnabled */
  async setAirlineEnabled(code, onSale) {
    if (typeof onSale !== 'boolean') throw validationError('Trạng thái bán không hợp lệ.');
    if (!(await this.airlines.setOnSale(code, onSale))) throw new AppError('NOT_FOUND', `Không có hãng ${code}.`);
    return this.airlines.list();
  }

  /** CO14 saveAirport */
  async saveAirport(input, { isNew }) {
    const airport = {
      iata: String(input.iata ?? '').trim().toUpperCase(),
      name: cleanText(input.name),
      city: cleanText(input.city),
      country: cleanText(input.country),
      utcOffset: input.utcOffset,
      role: input.role,
    };
    const filled = (value) => value.length >= 1 && value.length <= 100;
    requireValid([
      [/^[A-Z]{3}$/.test(airport.iata), 'iata', 'Mã IATA gồm đúng 3 chữ cái.'],
      [filled(airport.name), 'name', 'Vui lòng nhập tên sân bay.'],
      [filled(airport.city), 'city', 'Vui lòng nhập thành phố.'],
      [filled(airport.country), 'country', 'Vui lòng nhập quốc gia.'],
      [
        typeof airport.utcOffset === 'number' && airport.utcOffset >= -12 && airport.utcOffset <= 14 && Number.isInteger(airport.utcOffset * 2),
        'utcOffset',
        'Múi giờ từ -12 đến 14, bước 0,5.',
      ],
      [['ORIGIN', 'DESTINATION'].includes(airport.role), 'role', 'Vui lòng chọn điểm đi hoặc điểm đến.'],
    ]);
    if (isNew) {
      const duplicate = () => new AppError('DUPLICATE', `Mã sân bay ${airport.iata} đã có trong danh mục.`, {
        fields: [{ field: 'iata', message: 'Mã IATA đã có trong danh mục.' }],
      });
      if (await this.airports.findByIata(airport.iata)) throw duplicate();
      try {
        await this.airports.create(airport);
      } catch (error) {
        if (error.code === 'ER_DUP_ENTRY') throw duplicate();
        throw error;
      }
    } else {
      if (!(await this.airports.findByIata(airport.iata))) throw new AppError('NOT_FOUND', `Không có sân bay ${airport.iata}.`);
      await this.airports.update(airport);
    }
    return this.airports.list();
  }

  // ----- UC14: tài khoản nhân viên -----

  async listStaff() {
    return (await this.staff.list()).map(publicStaff);
  }

  /** CO15 createStaff */
  async createStaff(input) {
    const info = { fullName: cleanText(input.fullName), email: cleanEmail(input.email), password: input.password, role: input.role };
    requireValid([...accountChecks(info), [ROLES.includes(info.role), 'role', 'Vui lòng chọn vai trò.']]);
    const duplicate = () => new AppError('DUPLICATE', 'Email này đã có tài khoản nhân viên.', {
      fields: [{ field: 'email', message: 'Email này đã có tài khoản.' }],
    });
    if (await this.staff.findByEmail(info.email)) throw duplicate();
    try {
      return publicStaff(await this.staff.create({ ...info, passwordHash: await this.tokens.hash(info.password), now: this.clock() }));
    } catch (error) {
      if (error.code === 'ER_DUP_ENTRY') throw duplicate();
      throw error;
    }
  }

  /** CO13 setStaffLocked, CO15 setStaffRole. Quản lý không tự khóa hay tự hạ vai trò của mình. */
  async updateStaff(manager, staffId, { active, role }) {
    const target = await this.staff.findById(staffId);
    if (!target) throw new AppError('NOT_FOUND', 'Không tìm thấy tài khoản nhân viên.');
    requireValid([
      [active === undefined || typeof active === 'boolean', 'active', 'Trạng thái không hợp lệ.'],
      [role === undefined || ROLES.includes(role), 'role', 'Vai trò không hợp lệ.'],
    ]);
    if (target.id === manager.id && (active === false || (role && role !== target.role))) {
      throw new AppError('FORBIDDEN', 'Bạn không thể tự khóa hoặc đổi vai trò của chính mình.');
    }
    if (role) await this.staff.setRole(staffId, role);
    if (active !== undefined) await this.staff.setActive(staffId, active);
    return publicStaff(await this.staff.findById(staffId));
  }
}
