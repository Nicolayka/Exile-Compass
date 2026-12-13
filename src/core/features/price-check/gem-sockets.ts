/** Support sockets are displayed only when explicitly present in copied/API data. */
export function copiedGemSockets(raw: string): number | undefined {
  const match = /^(?:Sockets|Support Gem Sockets|Гн[её]зда|Гн[её]зда поддержки)\s*:\s*(.*?)\s*$/imu.exec(raw);
  if (!match) return undefined;
  const value = match[1]!.trim();
  const count = /^\d+$/.test(value) ? Number(value) : /^[A-Z](?:[ -][A-Z])*$/.test(value) ? value.split(/[ -]/).length : NaN;
  return Number.isInteger(count) && count >= 0 && count <= 5 ? count : undefined;
}
