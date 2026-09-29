import { drizzle } from "drizzle-orm/postgres-js";
import { migrate } from "drizzle-orm/postgres-js/migrator";
import postgres from "postgres";
import { fileURLToPath } from "node:url";
import path from "node:path";
import { loadDotenv } from "../lib/load-dotenv.js";
import {
  postgresOptions,
  resolveMigrationDatabaseUrl,
} from "./options.js";

loadDotenv();

const connectionString = resolveMigrationDatabaseUrl();

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const migrationsFolder = path.resolve(__dirname, "../../drizzle");

async function main() {
  const migrationClient = postgres(
    connectionString,
    postgresOptions(connectionString, 1),
  );
  const db = drizzle(migrationClient);
  console.log("Running migrations from", migrationsFolder);
  if (process.env.DATABASE_URL_UNPOOLED?.trim()) {
    console.log("Using DATABASE_URL_UNPOOLED (direct / non-pooler)");
  }
  await migrate(db, { migrationsFolder });
  await migrationClient.end();
  console.log("Migrations complete");
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
