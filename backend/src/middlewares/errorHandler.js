import { AppError } from '../domain/errors.js';

export const notFoundHandler = (_req, _res, next) => next(new AppError('NOT_FOUND', 'Không có API này.'));

/** Mọi lỗi trả về dạng {code, message, details}. */
export function errorHandler(error, _req, res, _next) {
  if (error instanceof AppError) {
    return res.status(error.status).json({ code: error.code, message: error.message, details: error.details });
  }
  if (error.type === 'entity.parse.failed' || error.type === 'entity.too.large') {
    return res.status(400).json({ code: 'VALIDATION_ERROR', message: 'Dữ liệu gửi lên không hợp lệ.' });
  }
  console.error(error);
  return res.status(500).json({ code: 'INTERNAL_ERROR', message: 'Hệ thống gặp sự cố. Vui lòng thử lại sau.' });
}
