import { drizzle, type PostgresJsDatabase } from "drizzle-orm/postgres-js";
import postgres from "postgres";
import { loadDotenv } from "../lib/load-dotenv.js";
import * as schema from "./schema.js";
import {
  postgresOptions,
  resolveRuntimeDatabaseUrl,
} from "./options.js";

loadDotenv();

type Db = PostgresJsDatabase<typeof schema>;
type Sql = ReturnType<typeof postgres>;

let client: Sql | undefined;
let dbInstance: Db | undefined;

function ensureDb(): Db {
  if (dbInstance) return dbInstance;
  const connectionString = resolveRuntimeDatabaseUrl();
  client = postgres(connectionString, postgresOptions(connectionString));
  dbInstance = drizzle(client, { schema });
  return dbInstance;
}

/**
 * Lazy DB so importing the app module does not throw when DATABASE_URL is
 * missing — the Vercel entry can return a JSON boot error instead.
 */
export const db: Db = new Proxy({} as Db, {
  get(_target, prop, receiver) {
    const value = Reflect.get(ensureDb() as object, prop, receiver);
    return typeof value === "function"
      ? (value as (...args: unknown[]) => unknown).bind(ensureDb())
      : value;
  },
});

export const sql: Sql = new Proxy({} as Sql, {
  get(_target, prop, receiver) {
    ensureDb();
    const value = Reflect.get(client as object, prop, receiver);
    return typeof value === "function"
      ? (value as (...args: unknown[]) => unknown).bind(client)
      : value;
  },
  apply(_target, thisArg, args) {
    ensureDb();
    return Reflect.apply(client as unknown as (...a: unknown[]) => unknown, thisArg, args);
  },
}) as Sql;
