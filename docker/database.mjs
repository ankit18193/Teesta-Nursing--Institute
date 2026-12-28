// Compose runs inside a separate network namespace. Keep the host .env unchanged.
if (process.env.USE_HOST_DATABASE === "1") {
  let url;
  try {
    url = new URL(process.env.DATABASE_URL);
    if (!["postgres:", "postgresql:"].includes(url.protocol) || !url.hostname) {
      throw new Error();
    }
  } catch {
    // URL parsing exceptions can contain the full connection string.
    throw new Error("A valid PostgreSQL DATABASE_URL is required");
  }
  if (["localhost", "127.0.0.1", "[::1]"].includes(url.hostname)) {
    url.hostname = "host.docker.internal";
    process.env.DATABASE_URL = url.href;
  }
}
