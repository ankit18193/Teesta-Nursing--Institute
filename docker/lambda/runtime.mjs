const required = ["DATABASE_URL", "JWT_SECRET", "CLOUDINARY_CLOUD_NAME", "CLOUDINARY_API_KEY", "CLOUDINARY_API_SECRET"];

export function configure(secret) {
  if (!required.every(key => typeof secret?.[key] === "string" && secret[key].trim()) ||
      Buffer.byteLength(secret.JWT_SECRET) < 32) throw Error("Missing runtime configuration");
  let db;
  try { db = new URL(secret.DATABASE_URL); }
  catch { throw Error("Invalid database location"); }
  if (!["postgres:", "postgresql:"].includes(db.protocol) || !db.username || !db.password ||
      !db.hostname.includes(".") || /^(localhost|127\.|0\.0\.0\.0|host\.docker\.internal)/i.test(db.hostname) ||
      db.searchParams.has("host") || db.searchParams.has("sslcert") ||
      db.searchParams.getAll("sslmode").join() !== "require" ||
      db.searchParams.getAll("sslaccept").join() !== "strict" ||
      db.searchParams.getAll("connection_limit").join() !== "1") {
    throw Error("Use a remote TLS PostgreSQL pool with one connection per instance");
  }
  if (secret.PG_CA_PEM) {
    if (!/^-----BEGIN CERTIFICATE-----/.test(secret.PG_CA_PEM)) throw Error("Invalid database CA");
    db.searchParams.set("sslcert", "/tmp/postgres-ca.pem");
  }
  // Only application keys are allowed. Never merge arbitrary keys into process.env.
  return { ...Object.fromEntries(required.map(key => [key,secret[key]])), DATABASE_URL:db.href };
}
