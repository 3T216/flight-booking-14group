import { setTimeout as sleep } from 'node:timers/promises';
import { SimulatedAirlineAdapter } from './SimulatedAirlineAdapter.js';

export class VietnamAirlinesAdapter extends SimulatedAirlineAdapter {
  constructor(deps) { super({ ...deps, code: 'VN', ticketPrefix: '738' }); }
}

export class VietjetAdapter extends SimulatedAirlineAdapter {
  constructor(deps) { super({ ...deps, code: 'VJ', ticketPrefix: '978' }); }
}

export class BambooAdapter extends SimulatedAirlineAdapter {
  constructor(deps) { super({ ...deps, code: 'QH', ticketPrefix: '926' }); }
}

export class VietravelAdapter extends SimulatedAirlineAdapter {
  constructor(deps) { super({ ...deps, code: 'VU', ticketPrefix: '967' }); }

  /** Công tắc AIRLINE_TIMEOUT: hãng treo lâu hơn mọi giới hạn chờ rồi báo lỗi. */
  async beforeCall() {
    if (await this.switches.isOn('AIRLINE_TIMEOUT')) {
      await sleep(60_000, undefined, { ref: false });
      throw new Error('Hãng không phản hồi');
    }
  }
}
