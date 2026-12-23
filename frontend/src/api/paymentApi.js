import { customerClient } from './client.js';

export const pay = (bookingId, method) => customerClient.post('/payments', { bookingId, method, acceptedTerms: true });
export const acceptPrice = (bookingId, newTotal) => customerClient.post(`/bookings/${bookingId}/accept-price`, { newTotal });
