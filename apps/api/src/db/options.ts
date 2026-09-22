/**
 * Shared postgres.js options for app + migrations.
 * Render (and most hosted Postgres) need TLS; local Docker usually does not.
 */
export function postgresOptions(connectionString: string, max = 5) {
  const forceSsl = process.env.DATABASE_SSL === "true";
  const forceNoSsl = process.env.DATABASE_SSL === "false";
  const looksHosted =
    /render\.com|neon\.tech|supabase\.co|sslmode=require/i.test(
      connectionString,
    );

  const ssl = forceNoSsl
    ? undefined
    : forceSsl || looksHosted
      ? ("require" as const)
      : undefined;

  return {
    max,
    ...(ssl ? { ssl } : {}),
  };
}
