import { publicClient, queryString } from './client.js';

export const searchFlights = (criteria) => publicClient.get(`/flights?${queryString(criteria)}`);
export const getAirports = () => publicClient.get('/airports');
export const getAirlines = () => publicClient.get('/airlines');
export const getConfig = () => publicClient.get('/config');
