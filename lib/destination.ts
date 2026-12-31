// Call only from server modules. No DNS, HTTP or preview fetches.
export function approved(raw: string, allow: string) {
  try {
    if (
      !/^https:\/\/[a-z0-9.-]+(?::443)?(?:[/?#]|$)/i.test(raw) ||
      /[\\\s]/.test(raw) ||
      raw.length > 2048
    )
      return null;
    const u = new URL(raw),
      host = u.hostname;
    if (
      u.port ||
      u.username ||
      u.password ||
      host.length > 253 ||
      !/^([a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z]{2,63}$/.test(host)
    )
      return null;
    if (
      /\.(localhost|local|lan|internal|home|arpa|invalid|test|example|onion|corp|private|localdomain)$/.test(
        host,
      )
    )
      return null;
    if (!allow.split(",").some((x) => x.trim().toLowerCase() === host))
      return null;
    return u.href.length <= 2048 ? u.href : null;
  } catch {
    return null;
  }
}
