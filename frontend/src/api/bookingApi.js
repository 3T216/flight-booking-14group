import { customerClient, publicClient, queryString } from './client.js';

export const createBooking = (data) => customerClient.post('/bookings', data);
export const getBooking = (id) => customerClient.get(`/bookings/${id}`);
export const savePassengers = (id, passengers) => customerClient.put(`/bookings/${id}/passengers`, { passengers });
export const saveContact = (id, contact) => customerClient.put(`/bookings/${id}/contact`, contact);
export const getSeatMap = (segmentId) => customerClient.get(`/segments/${segmentId}/seatmap`);
export const selectSeat = (id, choice) => customerClient.put(`/bookings/${id}/seats`, choice);
export const holdBooking = (id) => customerClient.post(`/bookings/${id}/hold`);
export const getMyBookings = () => customerClient.get('/customers/me/bookings');
export const lookupBooking = (code, email) => publicClient.get(`/bookings/lookup?${queryString({ code, email })}`);
export const requestCancel = (code, data) => publicClient.post(`/bookings/${encodeURIComponent(code)}/cancel-request`, data);
