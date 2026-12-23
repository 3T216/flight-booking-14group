import { AppError, validationError } from '../domain/errors.js';
import { accountChecks, cleanEmail, cleanPhone, cleanText, isPhone, requireValid } from './validators.js';

const publicCustomer = ({ id, fullName, email, phone }) => ({ id, fullName, email, phone });

export class CustomerService {
  constructor({ customers, tokens, clock }) {
    Object.assign(this, { customers, tokens, clock });
  }

  /** CO10 registerCustomer */
  async registerCustomer(input) {
    const info = {
      fullName: cleanText(input.fullName),
      email: cleanEmail(input.email),
      phone: cleanPhone(input.phone),
      password: input.password,
    };
    requireValid([
      ...accountChecks(info),
      [isPhone(info.phone), 'phone', 'Số điện thoại gồm 9 đến 11 chữ số.'],
    ]);
    const duplicate = () =>
      validationError('Email này đã có tài khoản. Vui lòng đăng nhập.', [{ field: 'email', message: 'Email này đã có tài khoản.' }]);
    if (await this.customers.findByEmail(info.email)) throw duplicate();
    try {
      const customer = await this.customers.create({
        ...info, passwordHash: await this.tokens.hash(info.password), now: this.clock(),
      });
      return this.#session(customer);
    } catch (error) {
      if (error.code === 'ER_DUP_ENTRY') throw duplicate();
      throw error;
    }
  }

  async loginCustomer(email, password) {
    const customer = await this.customers.findByEmail(cleanEmail(email));
    const matched = await this.tokens.verify(password, customer?.passwordHash);
    if (!matched || !customer.active) throw new AppError('UNAUTHORIZED', 'Email hoặc mật khẩu không đúng.');
    return this.#session(customer);
  }

  async requireCustomer(token) {
    const customer = await this.customers.findById(this.tokens.read('customer', token));
    if (!customer?.active) throw new AppError('UNAUTHORIZED', 'Vui lòng đăng nhập để tiếp tục.');
    return publicCustomer(customer);
  }

  #session(customer) {
    return { token: this.tokens.sign('customer', customer.id), customer: publicCustomer(customer) };
  }
}
