/** 6 công tắc tạo lỗi để kiểm thử. oneShot: tự tắt sau khi kích hoạt một lần. */
export const SWITCHES = Object.freeze({
  AIRLINE_TIMEOUT: { label: 'Vietravel Airlines không phản hồi', oneShot: false },
  SEAT_TAKEN: { label: 'Ghế vừa bị khách khác giữ', oneShot: true },
  SHORT_HOLD: { label: 'Giữ chỗ chỉ 20 giây', oneShot: false },
  PRICE_CHANGED: { label: 'Giá tăng 300.000 ₫ khi thanh toán', oneShot: true },
  PAYMENT_FAILED: { label: 'Thanh toán thất bại', oneShot: true },
  ISSUE_FAILED: { label: 'Hãng xuất vé thất bại', oneShot: true },
});

export class TestSwitches {
  constructor(db) {
    this.db = db;
  }

  async list() {
    const rows = await this.db.query('SELECT name, enabled FROM sim_switch');
    const enabled = Object.fromEntries(rows.map((r) => [r.name, Boolean(r.enabled)]));
    return Object.entries(SWITCHES).map(([name, info]) => ({ name, ...info, enabled: enabled[name] ?? false }));
  }

  async set(name, enabled) {
    await this.db.query('UPDATE sim_switch SET enabled = ? WHERE name = ?', [enabled, name]);
  }

  async isOn(name) {
    const [row] = await this.db.query('SELECT enabled FROM sim_switch WHERE name = ?', [name]);
    return Boolean(row?.enabled);
  }

  /** Trả true đúng một lần rồi tự tắt công tắc. */
  async consume(name) {
    const result = await this.db.query('UPDATE sim_switch SET enabled = 0 WHERE name = ? AND enabled = 1', [name]);
    return result.affectedRows === 1;
  }
}
