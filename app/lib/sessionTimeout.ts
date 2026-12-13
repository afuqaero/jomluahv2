// One idle limit for every role. After this long with no activity, students
// are signed out and the counsellor and admin portals need a fresh sign-in.
export const IDLE_TIMEOUT_MINUTES = 5;
export const IDLE_TIMEOUT_MS = IDLE_TIMEOUT_MINUTES * 60 * 1000;
