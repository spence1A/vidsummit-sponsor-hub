export { COOKIE_NAME, ONE_YEAR_MS } from "@shared/const";

// Generate login URL at runtime so redirect URI reflects the current origin.
// All users (admin + sponsor) use email+password login at /sponsor-login
export const getLoginUrl = () => "/sponsor-login";
