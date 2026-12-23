/** Lỗi nghiệp vụ, được errorHandler đổi thành JSON {code, message, details}. */
export class AppError extends Error {
  constructor(code, message, details) {
    super(message);
    this.name = 'AppError';
    this.code = code;
    this.status = HTTP_STATUS[code] ?? 500;
    this.details = details;
  }
}

/** Mã lỗi chính ở mục 4.2.2 của báo cáo. */
const HTTP_STATUS = {
  VALIDATION_ERROR: 400,
  UNAUTHORIZED: 401,
  PAYMENT_FAILED: 402,
  FORBIDDEN: 403,
  NOT_FOUND: 404,
  SEAT_TAKEN: 409,
  FARE_SOLD_OUT: 409,
  PRICE_CHANGED: 409,
  INVALID_STATE: 409,
  DUPLICATE: 409,
  HOLD_EXPIRED: 410,
  SEAT_RULE_VIOLATION: 422,
  PASSPORT_EXPIRING: 422,
  HOLD_LIMIT_REACHED: 429,
  ISSUE_FAILED: 502,
  AIRLINE_TIMEOUT: 504,
};

/** Lỗi dữ liệu nhập; fields là danh sách {field, message, seq?}. */
export const validationError = (message, fields) =>
  new AppError('VALIDATION_ERROR', message, fields ? { fields } : undefined);
