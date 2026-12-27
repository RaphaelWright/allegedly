import { defineConfig } from "@neon/config/v1";

export default defineConfig({
  // WorkOS handles sign-in, so Neon Auth stays off.
  auth: false,
  // Only the Nest API connects to the database.
  envFiles: ["apps/api/.env"],
  // Branch policy: per-branch tuning
  branch: (branch) => {
    if (branch.isDefault || branch.name === "development") {
      // Long-lived branches: no expiry, uses project defaults
      return {};
    }
    if (!branch.exists) {
      // New non-default branches: auto-expire
      // Run `neon checkout <name>` to create a new branch with these settings
      return { ttl: "7d" };
    }
    // Existing branch: no changes
    return {};
  },
});
