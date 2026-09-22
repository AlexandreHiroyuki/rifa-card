import { drizzle } from "drizzle-orm/postgres-js";
import postgres from "postgres";
import { loadDotenv } from "../lib/load-dotenv.js";
import * as schema from "./schema.js";
import { postgresOptions } from "./options.js";

loadDotenv();

const connectionString = process.env.DATABASE_URL;
if (!connectionString) {
  throw new Error("DATABASE_URL is required");
}

const client = postgres(connectionString, postgresOptions(connectionString));

export const db = drizzle(client, { schema });
export { client as sql };
