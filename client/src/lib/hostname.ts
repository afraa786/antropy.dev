/** Turns whatever a person typed ("https://Example.com/path") into a bare hostname, or null if it isn't one. */
export function normalizeHostname(input: string): string | null {
  let value = input.trim().toLowerCase();
  if (!value) return null;
  value = value.replace(/^[a-z][a-z0-9+.-]*:\/\//, "");
  value = value.split(/[/?#]/)[0];
  value = value.replace(/^.*@/, "").replace(/:\d+$/, "").replace(/\.$/, "");
  if (value.length > 253) return null;
  const label = "[a-z0-9]([a-z0-9-]{0,61}[a-z0-9])?";
  const pattern = new RegExp(`^(${label}\\.)+[a-z]{2,63}$`);
  return pattern.test(value) ? value : null;
}

/** Only lets a post-login redirect stay on this site. */
export function safeNext(value: string | null | undefined, fallback = "/dashboard"): string {
  if (!value) return fallback;
  if (!value.startsWith("/") || value.startsWith("//") || value.includes("\\")) return fallback;
  if (/[\u0000-\u001f]/.test(value)) return fallback;
  return value;
}

export function homeWithDomain(hostname: string): string {
  return `/?domain=${encodeURIComponent(hostname)}`;
}
