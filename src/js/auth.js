const USERNAME_PREFIX = "deduhababosecondary@";

function normalizeUsername(raw) {
  let cleaned = String(raw || "")
    .trim()
    .toLowerCase()
    .replace(/\s+/g, "");

  if (!cleaned) return "";

  if (cleaned.startsWith(USERNAME_PREFIX)) {
    const suffix = cleaned.slice(USERNAME_PREFIX.length).replace(/[^a-z0-9._-]/g, "");
    return suffix ? `${USERNAME_PREFIX}${suffix}` : "";
  }

  const suffix = cleaned.replace(/[^a-z0-9._-]/g, "");
  return suffix ? `${USERNAME_PREFIX}${suffix}` : "";
}

function buildLoginEmail(username, explicitEmail) {
  const cleanEmail = String(explicitEmail || "").trim().toLowerCase();
  if (cleanEmail) return cleanEmail;
  const suffix = username.startsWith(USERNAME_PREFIX)
    ? username.slice(USERNAME_PREFIX.length)
    : username;
  return `${suffix}@deduhababosecondary.edu.et`;
}
