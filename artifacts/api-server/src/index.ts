import app from "./app";
import { logger } from "./lib/logger";
import { db } from "@workspace/db";
import { usersTable } from "@workspace/db/schema";
import { eq, count } from "drizzle-orm";
import bcrypt from "bcryptjs";

const rawPort = process.env["PORT"];

if (!rawPort) {
  throw new Error(
    "PORT environment variable is required but was not provided.",
  );
}

const port = Number(rawPort);

if (Number.isNaN(port) || port <= 0) {
  throw new Error(`Invalid PORT value: "${rawPort}"`);
}

async function seedAdminIfNeeded() {
  try {
    const [{ value: adminCount }] = await db
      .select({ value: count() })
      .from(usersTable)
      .where(eq(usersTable.role, "ADMIN"));

    if (Number(adminCount) === 0) {
      const adminEmail    = process.env["ADMIN_EMAIL"]    ?? "admin@gbsm";
      const adminPassword = process.env["ADMIN_PASSWORD"] ?? "gbsm123";
      const adminName     = process.env["ADMIN_NAME"]     ?? "Admin User";

      const hashed = await bcrypt.hash(adminPassword, 10);
      await db.insert(usersTable).values({
        name:     adminName,
        email:    adminEmail,
        password: hashed,
        role:     "ADMIN",
        phone:    "00000000000",
        isActive: true,
      });
      logger.info({ email: adminEmail }, "Admin user seeded on first boot");
    }
  } catch (err) {
    logger.error({ err }, "Failed to seed admin user");
  }
}

seedAdminIfNeeded().then(() => {
  app.listen(port, (err) => {
    if (err) {
      logger.error({ err }, "Error listening on port");
      process.exit(1);
    }

    logger.info({ port }, "Server listening");
  });
});
