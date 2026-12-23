import { createSession } from './createSession.jsx';

export const [CustomerSessionProvider, useCustomerSession] = createSession('customer');
