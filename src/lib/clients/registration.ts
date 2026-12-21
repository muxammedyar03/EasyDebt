/** Shop self-registration switches. */
export const OWNER_PHONE_SETTING_KEY = "owner_phone";

/** Sign-up is open unless SELF_REGISTRATION_ENABLED=false. */
export function isSelfRegistrationEnabled(): boolean {
  return process.env.SELF_REGISTRATION_ENABLED !== "false";
}
