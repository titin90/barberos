/**
 * El servidor hace POST al endpoint que entrega el navegador: solo se aceptan los
 * servicios de push de los navegadores, para que nadie lo use para llamar a otra URL.
 */
const ALLOWED_HOSTS = [
  /^fcm\.googleapis\.com$/,             // Chrome, Edge en Android, Brave
  /^android\.googleapis\.com$/,
  /^updates\.push\.services\.mozilla\.com$/, // Firefox
  /^web\.push\.apple\.com$/,            // Safari e iPhone
  /^[a-z0-9-]+\.notify\.windows\.com$/, // Edge en Windows
];

export function isAllowedPushEndpoint(endpoint: string): boolean {
  let u: URL;
  try { u = new URL(endpoint); } catch { return false; }
  if (u.protocol !== 'https:' || u.port !== '' || u.username || u.password) return false;
  const host = u.hostname.toLowerCase();
  return ALLOWED_HOSTS.some((re) => re.test(host));
}
