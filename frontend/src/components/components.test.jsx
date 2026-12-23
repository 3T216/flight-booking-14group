import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import Countdown from './Countdown.jsx';
import FlightCard from './FlightCard.jsx';
import SeatMap from './SeatMap.jsx';

afterEach(() => {
  cleanup();
  vi.useRealTimers();
});

const seatMap = {
  flightNo: 'VJ 938',
  columns: ['A', 'B'],
  seatTypes: [{ id: 'FRONT', name: 'Hàng đầu', rows: '1-3', price: 450000 }],
  seats: [
    { seatNo: '1A', row: 1, type: 'FRONT', price: 450000, available: true },
    { seatNo: '1B', row: 1, type: 'FRONT', price: 450000, available: false },
    { seatNo: '2A', row: 2, type: 'FRONT', price: 450000, available: true },
    { seatNo: '2B', row: 2, type: 'FRONT', price: 0, available: true },
  ],
};

describe('SeatMap', () => {
  it('cho chọn ghế trống, chặn ghế đã có người, ghi rõ ghế trong đơn', () => {
    const onPick = vi.fn();
    render(<SeatMap map={seatMap} owners={{ '2A': 1 }} activeSeq={1} onPick={onPick} />);
    fireEvent.click(screen.getByRole('button', { name: /Ghế 1A, Hàng đầu, 450\.000/ }));
    expect(onPick).toHaveBeenCalledWith(seatMap.seats[0]);
    expect(screen.getByRole('button', { name: /Ghế 1B.*đã có người/ }).disabled).toBe(true);
    expect(screen.getByRole('button', { name: /Ghế 2A.*hành khách 1/ }).getAttribute('aria-pressed')).toBe('true');
    expect(screen.getByRole('button', { name: /Ghế 2B.*Miễn phí/ })).toBeTruthy();
  });
});

describe('Countdown', () => {
  it('đếm về 00:00 và báo hết hạn đúng một lần', () => {
    vi.useFakeTimers();
    const onExpire = vi.fn();
    render(<Countdown seconds={3} onExpire={onExpire} />);
    expect(screen.getByRole('timer').textContent).toBe('00:03');
    act(() => vi.advanceTimersByTime(10_000));
    expect(screen.getByRole('timer').textContent).toBe('00:00');
    expect(onExpire).toHaveBeenCalledTimes(1);
  });
});

describe('FlightCard', () => {
  it('khóa hạng giá hết chỗ và trả về hạng được chọn', () => {
    const fare = { carryOnKg: 7, checkedKg: 20, refund: 'Không hoàn', change: 'Đổi có phí', freeSeat: false, adultFare: 4464000, seatsLeft: 9 };
    const flight = {
      id: 'x', airlineCode: 'VJ', airlineName: 'Vietjet Air', flightNo: 'VJ 938', aircraft: 'Airbus A321', from: 'HAN', to: 'NRT',
      departTime: '13:50', arriveTime: '21:20', arriveDayOffset: 0, durationMin: 330, tax: 1250000, serviceFee: 100000,
      fares: [{ ...fare, id: 'SAVER', name: 'Tiết kiệm', available: true }, { ...fare, id: 'BUSINESS', name: 'Thương gia', available: false }],
    };
    const onSelect = vi.fn();
    render(<FlightCard flight={flight} cheapest onSelect={onSelect} />);
    expect(screen.getByRole('button', { name: /Thương gia.*Hết chỗ/ }).disabled).toBe(true);
    fireEvent.click(screen.getByRole('button', { name: /Tiết kiệm/ }));
    expect(onSelect).toHaveBeenCalledWith(flight.fares[0]);
    expect(screen.getByText('Giá tốt nhất')).toBeTruthy();
  });
});
