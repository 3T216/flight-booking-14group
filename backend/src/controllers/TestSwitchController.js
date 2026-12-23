import { validationError } from '../domain/errors.js';

/** Chỉ được gắn vào ứng dụng khi config.testSwitches = true. */
export const testSwitchController = ({ switches, notifications }) => ({
  async list(_req, res) {
    res.json({ switches: await switches.list(), emails: await notifications.listRecent() });
  },
  async set(req, res) {
    if (typeof req.body.enabled !== 'boolean') throw validationError('Trạng thái công tắc không hợp lệ.');
    await switches.set(req.params.name, req.body.enabled);
    res.json({ switches: await switches.list() });
  },
});
