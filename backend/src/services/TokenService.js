import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import { AppError } from '../domain/errors.js';

/** Băm mật khẩu bằng bcrypt và cấp JWT có hạn 8 giờ (NFR04). */
export class TokenService {
  constructor({ jwtSecret, jwtExpiresIn, bcryptRounds }) {
    Object.assign(this, { jwtSecret, jwtExpiresIn, bcryptRounds });
    this.dummyHash = bcrypt.hash('no-such-account', bcryptRounds);
  }

  hash(password) {
    return bcrypt.hash(password, this.bcryptRounds);
  }

  /** Vẫn so sánh khi không có tài khoản, để thời gian trả lời không lộ email nào tồn tại. */
  async verify(password, hash) {
    const matched = await bcrypt.compare(String(password ?? ''), hash ?? (await this.dummyHash));
    return matched && Boolean(hash);
  }

  sign(kind, accountId) {
    return jwt.sign({ kind }, this.jwtSecret, { subject: String(accountId), expiresIn: this.jwtExpiresIn });
  }

  /** @returns id tài khoản, hoặc báo UNAUTHORIZED nếu token sai loại hay hết hạn. */
  read(kind, token) {
    try {
      const payload = jwt.verify(token, this.jwtSecret, { algorithms: ['HS256'] });
      if (payload.kind === kind) return Number(payload.sub);
    } catch {
      // Token hỏng hoặc hết hạn: báo cùng một lỗi bên dưới.
    }
    throw new AppError('UNAUTHORIZED', 'Phiên đăng nhập không hợp lệ hoặc đã hết hạn. Vui lòng đăng nhập lại.');
  }
}
