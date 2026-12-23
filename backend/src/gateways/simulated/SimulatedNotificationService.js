import { NotificationService } from '../NotificationService.js';

/** Email giả lập: lưu vào bảng sim_email thay vì gửi đi. */
export class SimulatedNotificationService extends NotificationService {
  constructor({ db, clock }) {
    super();
    this.db = db;
    this.clock = clock;
  }

  async deliver(recipient, subject, body) {
    await this.db.query('INSERT INTO sim_email (recipient, subject, body, sent_at) VALUES (?, ?, ?, ?)', [
      recipient, subject, body, this.clock(),
    ]);
  }

  listRecent(limit = 20) {
    return this.db.query(
      'SELECT id, recipient, subject, body, sent_at AS sentAt FROM sim_email ORDER BY id DESC LIMIT ?', [limit],
    );
  }
}
