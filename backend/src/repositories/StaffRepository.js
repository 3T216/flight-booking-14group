const COLUMNS = `id, full_name AS fullName, email, password_hash AS passwordHash, role, active, created_at AS createdAt`;
const toStaff = (r) => r && { ...r, active: Boolean(r.active) };

export class StaffRepository {
  constructor(db) {
    this.db = db;
  }

  async list() {
    return (await this.db.query(`SELECT ${COLUMNS} FROM staff_account ORDER BY id`)).map(toStaff);
  }

  async findById(id) {
    const [row] = await this.db.query(`SELECT ${COLUMNS} FROM staff_account WHERE id = ?`, [id]);
    return toStaff(row);
  }

  async findByEmail(email) {
    const [row] = await this.db.query(`SELECT ${COLUMNS} FROM staff_account WHERE email = ?`, [email]);
    return toStaff(row);
  }

  async create({ fullName, email, passwordHash, role, now }) {
    const { insertId } = await this.db.query(
      'INSERT INTO staff_account (full_name, email, password_hash, role, created_at) VALUES (?)',
      [[fullName, email, passwordHash, role, now]],
    );
    return this.findById(insertId);
  }

  async setRole(id, role) {
    await this.db.query('UPDATE staff_account SET role = ? WHERE id = ?', [role, id]);
  }

  async setActive(id, active) {
    await this.db.query('UPDATE staff_account SET active = ? WHERE id = ?', [active, id]);
  }
}
