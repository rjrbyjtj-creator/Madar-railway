import { User } from "../models/User.js";
import { logger } from "../utils/logger.js";

/**
 * Verify that an administrator exists without creating or promoting an account
 * using a predictable credential during application startup.
 *
 * Admin provisioning must use the application's authenticated/manual
 * administration workflow. Startup must never reset an existing password.
 */
export async function seedDefaultAdmin(): Promise<void> {
  try {
    const existingAdmin = await User.findOne({ role: "admin" })
      .select("_id email")
      .lean();

    if (existingAdmin) {
      logger.info({ email: existingAdmin.email }, "Admin account exists");
      return;
    }

    logger.warn(
      "No administrator account exists. Provision one through the secure admin setup workflow.",
    );
  } catch (error) {
    logger.error(
      { err: error instanceof Error ? error.message : error },
      "Failed to verify administrator account",
    );
  }
}
