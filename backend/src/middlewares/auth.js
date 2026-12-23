import { AppError } from '../domain/errors.js';

const bearer = (req) => /^Bearer (.+)$/.exec(req.get('authorization') ?? '')?.[1] ?? '';

export const requireCustomer = ({ customerService }) => async (req, _res, next) => {
  req.customer = await customerService.requireCustomer(bearer(req));
  next();
};

export const requireStaff = ({ adminService }) => async (req, _res, next) => {
  req.staff = await adminService.requireStaff(bearer(req));
  next();
};

export const requireManager = (req, _res, next) => {
  if (req.staff.role !== 'MANAGER') throw new AppError('FORBIDDEN', 'Chức năng này chỉ dành cho quản lý.');
  next();
};
