/**
 * Shared postgres.js options for app + migrations.
 * Render/Neon/Supabase need TLS; local Docker usually does not.
 *
 * Neon: use a pooled URL (`-pooler` hostname) for the app and a direct
 * (unpooled) URL for migrations — see `resolveRuntimeDatabaseUrl` /
 * `resolveMigrationDatabaseUrl`.
 */
export function postgresOptions(connectionString: string, max?: number) {
  const forceSsl = process.env.DATABASE_SSL === "true";
  const forceNoSsl = process.env.DATABASE_SSL === "false";
  const looksHosted =
    /render\.com|neon\.tech|supabase\.co|sslmode=require/i.test(
      connectionString,
    );
  const isNeonPooler = /-pooler\./i.test(connectionString);
  const onServerless =
    process.env.VERCEL === "1" || process.env.AWS_LAMBDA_FUNCTION_NAME != null;

  const ssl = forceNoSsl
    ? undefined
    : forceSsl || looksHosted
      ? ("require" as const)
      : undefined;

  // PgBouncer (Neon pooler) is transaction-mode — disable prepared statements.
  // Keep a tiny pool on serverless so each invocation does not hog slots.
  const resolvedMax =
    max ?? (onServerless || isNeonPooler || looksHosted ? 1 : 5);

  return {
    max: resolvedMax,
    ...(isNeonPooler ? { prepare: false as const } : {}),
    ...(ssl ? { ssl } : {}),
  };
}

/** Runtime / app queries — prefer pooled Neon URL. */
export function resolveRuntimeDatabaseUrl(): string {
  const url = process.env.DATABASE_URL?.trim();
  if (!url) {
    throw new Error("DATABASE_URL is required");
  }
  return url;
}

/**
 * Migrations / drizzle-kit — prefer direct (unpooled) Neon URL.
 * Falls back to DATABASE_URL for local Docker / single-URL setups.
 */
export function resolveMigrationDatabaseUrl(): string {
  const unpooled = process.env.DATABASE_URL_UNPOOLED?.trim();
  if (unpooled) return unpooled;
  return resolveRuntimeDatabaseUrl();
}
