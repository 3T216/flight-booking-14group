import { validationError } from '../domain/errors.js';

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export const cleanEmail = (value) => String(value ?? '').trim().toLowerCase();
export const cleanText = (value) => String(value ?? '').trim().replace(/\s+/g, ' ');
export const cleanPhone = (value) => String(value ?? '').replace(/[\s.-]/g, '');

export const isEmail = (value) => value.length <= 120 && EMAIL.test(value);
export const isPhone = (value) => /^\d{9,11}$/.test(value);

/** checks: mảng [điều kiện đúng, tên trường, thông báo]. */
export function requireValid(checks) {
  const fields = checks.filter(([ok]) => !ok).map(([, field, message]) => ({ field, message }));
  if (fields.length > 0) throw validationError(fields[0].message, fields);
}

export const accountChecks = ({ fullName, email, password }) => [
  [fullName.length >= 2 && fullName.length <= 100, 'fullName', 'Họ tên phải có từ 2 đến 100 ký tự.'],
  [isEmail(email), 'email', 'Email không đúng định dạng.'],
  [typeof password === 'string' && password.length >= 6, 'password', 'Mật khẩu phải có ít nhất 6 ký tự.'],
  // bcrypt chỉ dùng 72 byte đầu.
  [Buffer.byteLength(String(password ?? '')) <= 72, 'password', 'Mật khẩu dài tối đa 72 ký tự.'],
];
