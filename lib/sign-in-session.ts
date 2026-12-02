export const REMEMBER_ME_DAYS = 30;
export const SHARED_DEVICE_HOURS = 1;
export const SIGN_IN_PREFERENCE_COOKIE = "cvsdgo_sign_in_preference";
export const SIGN_IN_PREFERENCE_PATH = "/sign-in";

export function readSignInPreference(value: string | undefined): boolean | null {
  return value === "remember" ? true : value === "shared" ? false : null;
}

export function signInDestination(value: string | undefined, origin?: string): string {
  if (!value) return "/";
  const base = origin ?? "https://local.invalid";
  try {
    const url = new URL(value, base);
    if (url.origin !== base || (!origin && !value.startsWith("/"))) return "/";
    if (url.pathname.startsWith("//") || /^\/sign-in(?:\/|$)/i.test(url.pathname)) return "/";
    return url.pathname + url.search + url.hash;
  } catch {
    return "/";
  }
}
