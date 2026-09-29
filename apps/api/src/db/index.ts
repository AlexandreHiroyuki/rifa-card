import { drizzle } from "drizzle-orm/postgres-js";
import postgres from "postgres";
import { loadDotenv } from "../lib/load-dotenv.js";
import * as schema from "./schema.js";
import {
  postgresOptions,
  resolveRuntimeDatabaseUrl,
} from "./options.js";

loadDotenv();

const connectionString = resolveRuntimeDatabaseUrl();
const client = postgres(connectionString, postgresOptions(connectionString));

export const db = drizzle(client, { schema });
export { client as sql };
