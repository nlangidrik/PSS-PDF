/** Staff password sign-in. Off unless ENABLE_PASSWORD_LOGIN is exactly "true". */
export function passwordLoginEnabled(): boolean {
  return process.env.ENABLE_PASSWORD_LOGIN?.trim().toLowerCase() === "true";
}

/** Password form on the landing and login pages. Same switch as the credentials provider. */
export function staffPasswordLoginEnabled(): boolean {
  return passwordLoginEnabled();
}

/** Editor the staff member should land on. `/` when nginx serves it at the site root. */
export function editorPublicUrl(): string {
  return process.env.EDITOR_PUBLIC_URL?.trim() || "/";
}
