import { publicClient } from './client.js';

export const getTestState = () => publicClient.get('/test-switches');
export const setSwitch = (name, enabled) => publicClient.put(`/test-switches/${name}`, { enabled });
