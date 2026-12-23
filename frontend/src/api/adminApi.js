import { queryString, staffClient } from './client.js';

export const listBookings = (filter) => staffClient.get(`/admin/bookings?${queryString(filter)}`);
export const getBookingDetail = (code) => staffClient.get(`/admin/bookings/${encodeURIComponent(code)}`);
export const performAction = (code, action, note) =>
  staffClient.post(`/admin/bookings/${encodeURIComponent(code)}/${action}`, { note });
export const getFees = () => staffClient.get('/admin/fees');
export const saveFees = (fees) => staffClient.put('/admin/fees', { fees });
export const saveAirline = (code, onSale) => staffClient.put(`/admin/airlines/${code}`, { onSale });
export const createAirport = (airport) => staffClient.post('/admin/airports', airport);
export const updateAirport = (airport) => staffClient.put(`/admin/airports/${airport.iata}`, airport);
export const listStaff = () => staffClient.get('/admin/staff');
export const createStaff = (info) => staffClient.post('/admin/staff', info);
export const updateStaff = (id, change) => staffClient.patch(`/admin/staff/${id}`, change);
