/** Ba hạng giá và điều kiện đi kèm (UC02, Hình 4.14). */
export const FARE_CLASSES = Object.freeze({
  SAVER: {
    id: 'SAVER',
    name: 'Phổ thông tiết kiệm',
    carryOnKg: 7,
    checkedKg: 20,
    refund: 'Không hoàn',
    change: 'Đổi có phí',
    freeSeat: false,
  },
  FLEX: {
    id: 'FLEX',
    name: 'Phổ thông linh hoạt',
    carryOnKg: 7,
    checkedKg: 30,
    refund: 'Hoàn có phí',
    change: 'Đổi miễn phí 1 lần',
    freeSeat: false,
  },
  BUSINESS: {
    id: 'BUSINESS',
    name: 'Thương gia',
    carryOnKg: 14,
    checkedKg: 40,
    refund: 'Hoàn linh hoạt',
    change: 'Đổi linh hoạt',
    freeSeat: true,
  },
});
