import dns from "node:dns";
import { MongoClient, Db, ServerApiVersion } from "mongodb";
import { env } from "./env.js";

// Ensure DNS SRV records resolve cleanly in Windows/local router environments
try {
  dns.setServers(["8.8.8.8", "1.1.1.1"]);
} catch {
  // Fall back to system DNS
}

function sanitizeMongoUri(rawUri: string): string {
  try {
    const u = new URL(rawUri);
    if (u.username && u.password) {
      const decodedUser = decodeURIComponent(u.username);
      const decodedPass = decodeURIComponent(u.password);
      const user = encodeURIComponent(decodedUser);
      const pass = encodeURIComponent(decodedPass);
      const path = u.pathname || `/${env.DB_NAME}`;
      const search = u.search || "?retryWrites=true&w=majority";
      return `${u.protocol}//${user}:${pass}@${u.host}${path}${search}`;
    }
    return rawUri;
  } catch {
    return rawUri;
  }
}

let client: MongoClient | null = null;
let dbInstance: Db | null = null;

export async function connectToDatabase(): Promise<Db> {
  if (dbInstance && client) {
    return dbInstance;
  }

  try {
    const uri = sanitizeMongoUri(env.MONGODB_URI);
    const clientOptions: any = {
      serverApi: {
        version: ServerApiVersion.v1,
        strict: true,
        deprecationErrors: true,
      },
    };
    client = new MongoClient(uri, clientOptions);

    await client.connect();
    dbInstance = client.db(env.DB_NAME);

    // Verify connection with a ping
    await dbInstance.command({ ping: 1 });
    console.log(`[Database] Successfully connected to MongoDB Atlas database: ${env.DB_NAME}`);

    // Ensure database indexes
    await ensureIndexes();

    return dbInstance;
  } catch (error) {
    console.error("[Database] Connection to MongoDB failed:", error instanceof Error ? error.message : "Unknown error");
    client = null;
    dbInstance = null;
    throw error;
  }
}

export function getDatabase(): Db {
  if (!dbInstance) {
    throw new Error("[Database] Database is not connected. Call connectToDatabase() first.");
  }
  return dbInstance;
}

export function getClient(): MongoClient {
  if (!client) {
    throw new Error("[Database] MongoClient is not connected. Call connectToDatabase() first.");
  }
  return client;
}

export function isDatabaseConnected(): boolean {
  return dbInstance !== null;
}

export async function ensureIndexes(): Promise<void> {
  if (!dbInstance) return;
  try {
    const bookingsCol = dbInstance.collection("bookings");
    await Promise.all([
      bookingsCol.createIndex(
        { studioId: 1, status: 1, startTime: 1 },
        { name: "idx_studio_status_start" }
      ),
      bookingsCol.createIndex(
        { creatorId: 1, createdAt: -1 },
        { name: "idx_creator_created" }
      ),
      bookingsCol.createIndex(
        { hostId: 1, createdAt: -1 },
        { name: "idx_host_created" }
      ),
      bookingsCol.createIndex(
        { studioId: 1, createdAt: -1 },
        { name: "idx_studio_created" }
      ),
    ]);
  } catch (error) {
    console.warn(
      "[Database] Could not ensure all indexes:",
      error instanceof Error ? error.message : "Unknown error"
    );
  }
}

export async function pingDatabase(): Promise<boolean> {
  try {
    if (!client || !dbInstance) {
      return false;
    }
    await dbInstance.command({ ping: 1 });
    return true;
  } catch {
    return false;
  }
}

export async function closeDatabaseConnection(): Promise<void> {
  if (client) {
    await client.close();
    client = null;
    dbInstance = null;
    console.log("[Database] MongoDB connection closed.");
  }
}
