import { publicClient } from './client.js';

export const register = (info) => publicClient.post('/auth/register', info);
export const login = (email, password) => publicClient.post('/auth/login', { email, password });
export const adminLogin = (email, password) => publicClient.post('/admin/login', { email, password });
