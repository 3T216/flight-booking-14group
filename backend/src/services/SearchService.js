import { AppError, validationError } from '../domain/errors.js';
import { FARE_CLASSES } from '../domain/fareClasses.js';
import { addDays, arrivalOf, isValidDate, localDate } from '../domain/flightTime.js';
import { TAX } from '../domain/priceCalculator.js';
import { requireValid } from './validators.js';

const MAX_PASSENGERS = 9;
const MAX_DAYS_AHEAD = 330;
const FLIGHT_ID = /^([A-Z0-9]{2})(\d{1,5})-([A-Z]{3})-([A-Z]{3})-(\d{4}-\d{2}-\d{2})$/;

/** Hỏi song song các hãng đang bán rồi gộp kết quả (mẫu Facade). */
export class SearchService {
  constructor({ airlines, airports, fees, gateways, clock }) {
    Object.assign(this, { airlines, airports, fees, gateways, clock });
  }

  getAirports() {
    return this.airports.list();
  }

  getAirlines() {
    return this.airlines.list();
  }

  checkPaxCounts({ adults, children, infants }) {
    const whole = [adults, children, infants].every((n) => Number.isInteger(n) && n >= 0);
    requireValid([
      [whole && adults >= 1, 'adults', 'Cần ít nhất một người lớn.'],
      [whole && adults + children + infants <= MAX_PASSENGERS, 'adults', `Mỗi đơn có tối đa ${MAX_PASSENGERS} hành khách.`],
      [whole && infants <= adults, 'infants', 'Mỗi người lớn đi kèm tối đa một em bé.'],
    ]);
  }

  /** CO1 searchFlights */
  async searchFlights({ from, to, date, returnDate, adults, children, infants }) {
    this.checkPaxCounts({ adults, children, infants });
    const airports = await this.#airportMap();
    requireValid([
      [airports[from], 'from', 'Điểm đi không có trong danh mục sân bay.'],
      [airports[to], 'to', 'Điểm đến không có trong danh mục sân bay.'],
      [from !== to, 'to', 'Điểm đến phải khác điểm đi.'],
      [isValidDate(date), 'date', 'Ngày bay không hợp lệ.'],
    ]);
    const today = localDate(this.clock(), airports[from].utcOffset);
    requireValid([
      [date >= today, 'date', 'Ngày bay không được ở quá khứ.'],
      [date <= addDays(today, MAX_DAYS_AHEAD), 'date', `Chỉ tìm được chuyến trong ${MAX_DAYS_AHEAD} ngày tới.`],
      [!returnDate || (isValidDate(returnDate) && returnDate >= date), 'returnDate', 'Ngày về phải bằng hoặc sau ngày đi.'],
    ]);

    const [airlines, fees] = await Promise.all([this.airlines.list(), this.#feeMap()]);
    const selling = airlines.filter((a) => a.onSale && this.gateways[a.code]);
    const seatsNeeded = adults + children;
    const results = await Promise.allSettled(selling.map((a) => this.gateways[a.code].search({ from, to, date })));

    const flights = [];
    const warnings = [];
    results.forEach((result, i) => {
      const airline = selling[i];
      if (result.status === 'fulfilled') {
        flights.push(...result.value.map((raw) => this.#toOffer(raw, airline, fees[airline.code], airports, seatsNeeded)));
      } else {
        console.warn(`${airline.name}: ${result.reason.message}`);
        warnings.push({ airlineCode: airline.code, message: `${airline.name} tạm thời không có dữ liệu.` });
      }
    });
    flights.sort((a, b) => a.fares[0].adultFare - b.fares[0].adultFare);
    return { flights, warnings };
  }

  /** Lấy lại chuyến và giá từ hãng theo mã chuyến khách đã chọn. */
  async findOffer(flightId, { adults, children }) {
    const match = FLIGHT_ID.exec(String(flightId ?? ''));
    if (!match || !isValidDate(match[5])) throw validationError('Mã chuyến bay không hợp lệ.');
    const [, code, , from, to, date] = match;
    const [airlines, fees, airports] = await Promise.all([this.airlines.list(), this.#feeMap(), this.#airportMap()]);
    const airline = airlines.find((a) => a.code === code && a.onSale);
    const raw = airline && airports[from] && airports[to] ? await this.gateways[code].search({ from, to, date }) : [];
    const offers = raw.map((r) => this.#toOffer(r, airline, fees[code], airports, adults + children));
    const offer = offers.find((o) => o.id === flightId);
    if (!offer) throw new AppError('FARE_SOLD_OUT', 'Chuyến bay này không còn được bán. Vui lòng chọn chuyến khác.');
    return offer;
  }

  #toOffer(raw, airline, serviceFee, airports, seatsNeeded) {
    const { arriveAtUtc, departAtUtc, arriveTime, arriveDayOffset } = arrivalOf(
      raw.date, raw.departTime, raw.durationMin, airports[raw.from].utcOffset, airports[raw.to].utcOffset,
    );
    return {
      id: `${raw.flightNo.replace(' ', '')}-${raw.from}-${raw.to}-${raw.date}`,
      airlineCode: airline.code,
      airlineName: airline.name,
      flightNo: raw.flightNo,
      aircraft: raw.aircraft,
      from: raw.from,
      to: raw.to,
      date: raw.date,
      departTime: raw.departTime,
      arriveTime,
      arriveDayOffset,
      durationMin: raw.durationMin,
      departAtUtc,
      arriveAtUtc,
      serviceFee,
      tax: TAX.ADT,
      fares: raw.fares.map((f) => ({
        ...FARE_CLASSES[f.fareClass],
        adultFare: f.adultFare,
        seatsLeft: f.seatsLeft,
        available: f.seatsLeft >= seatsNeeded,
      })),
    };
  }

  async #airportMap() {
    return Object.fromEntries((await this.airports.list()).map((a) => [a.iata, a]));
  }

  async #feeMap() {
    return Object.fromEntries((await this.fees.list()).map((f) => [f.airlineCode, f.amount]));
  }
}
