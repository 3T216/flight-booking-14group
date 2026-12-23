import { createSession } from './createSession.jsx';

export const [StaffSessionProvider, useStaffSession] = createSession('staff');
