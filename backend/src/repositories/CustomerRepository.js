const COLUMNS = `id, full_name AS fullName, email, phone, password_hash AS passwordHash, active`;
const toCustomer = (r) => r && { ...r, active: Boolean(r.active) };

export class CustomerRepository {
  constructor(db) {
    this.db = db;
  }

  async findById(id) {
    const [row] = await this.db.query(`SELECT ${COLUMNS} FROM customer_account WHERE id = ?`, [id]);
    return toCustomer(row);
  }

  async findByEmail(email) {
    const [row] = await this.db.query(`SELECT ${COLUMNS} FROM customer_account WHERE email = ?`, [email]);
    return toCustomer(row);
  }

  async create({ fullName, email, phone, passwordHash, now }) {
    const { insertId } = await this.db.query(
      'INSERT INTO customer_account (full_name, email, phone, password_hash, created_at) VALUES (?)',
      [[fullName, email, phone, passwordHash, now]],
    );
    return this.findById(insertId);
  }
}
