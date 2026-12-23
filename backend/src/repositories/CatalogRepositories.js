export class AirlineRepository {
  constructor(db) {
    this.db = db;
  }

  async list() {
    const rows = await this.db.query('SELECT code, name, ticket_prefix AS ticketPrefix, on_sale AS onSale FROM airline ORDER BY name');
    return rows.map((r) => ({ ...r, onSale: Boolean(r.onSale) }));
  }

  async setOnSale(code, onSale) {
    const { affectedRows } = await this.db.query('UPDATE airline SET on_sale = ? WHERE code = ?', [onSale, code]);
    return affectedRows > 0;
  }
}

const AIRPORT_COLUMNS = 'iata, name, city, country, utc_offset AS utcOffset, role';

export class AirportRepository {
  constructor(db) {
    this.db = db;
  }

  list() {
    return this.db.query(`SELECT ${AIRPORT_COLUMNS} FROM airport ORDER BY role, city, iata`);
  }

  async findByIata(iata) {
    const [row] = await this.db.query(`SELECT ${AIRPORT_COLUMNS} FROM airport WHERE iata = ?`, [iata]);
    return row;
  }

  async create({ iata, name, city, country, utcOffset, role }) {
    await this.db.query('INSERT INTO airport (iata, name, city, country, utc_offset, role) VALUES (?)', [
      [iata, name, city, country, utcOffset, role],
    ]);
  }

  async update({ iata, name, city, country, utcOffset, role }) {
    await this.db.query('UPDATE airport SET name = ?, city = ?, country = ?, utc_offset = ?, role = ? WHERE iata = ?', [
      name, city, country, utcOffset, role, iata,
    ]);
  }
}

export class FeeRepository {
  constructor(db) {
    this.db = db;
  }

  list() {
    return this.db.query(
      `SELECT f.airline_code AS airlineCode, a.name AS airlineName, f.amount_per_pax AS amount, f.updated_at AS updatedAt
       FROM service_fee f JOIN airline a ON a.code = f.airline_code ORDER BY a.name`,
    );
  }

  async saveAll(fees, now) {
    await this.db.tx(async (conn) => {
      for (const [code, amount] of Object.entries(fees)) {
        await this.db.query('UPDATE service_fee SET amount_per_pax = ?, updated_at = ? WHERE airline_code = ?', [
          amount, now, code,
        ], conn);
      }
    });
  }
}
