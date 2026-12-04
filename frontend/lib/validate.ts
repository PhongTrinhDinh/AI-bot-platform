// Client-side checks only, for fast feedback. The backend must repeat them.

export type SignupForm = { username: string; password: string; confirm: string; terms: boolean };

export function checkSignup(f: SignupForm): Partial<Record<keyof SignupForm, string>> {
  const e: Partial<Record<keyof SignupForm, string>> = {};
  if (/\s/.test(f.username)) e.username = `Spaces are not allowed. Try ${f.username.trim().replace(/\s+/g, "_")}.`;
  else if (!/^[A-Za-z0-9_]{3,30}$/.test(f.username)) e.username = "Use 3–30 characters: letters, numbers and _";
  if (f.password.length < 8) e.password = "Use at least 8 characters.";
  if (f.confirm !== f.password) e.confirm = "Passwords do not match.";
  if (!f.terms) e.terms = "Please accept the Terms and Privacy notice.";
  return e;
}

export function passwordStrength(pw: string): { level: 1 | 2 | 3; label: string } {
  const kinds = [/[a-z]/, /[A-Z]/, /[0-9]/, /[^A-Za-z0-9]/].filter((r) => r.test(pw)).length;
  if (pw.length >= 12 && kinds >= 3) return { level: 3, label: "Strong" };
  if (pw.length >= 8 && kinds >= 2) return { level: 2, label: "Medium" };
  return { level: 1, label: "Weak" };
}
