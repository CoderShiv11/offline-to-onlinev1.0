import { describe, it } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";

const ROOT = process.cwd();

describe("Security, Docker & No-Gradient Invariants", () => {
  it("ensures migration 012 revokes anon writes and keeps audit logs append-only", () => {
    const sql = fs.readFileSync(
      path.join(
        ROOT,
        "supabase/migrations/012_strict_least_privilege_and_audit.sql"
      ),
      "utf8"
    );
    assert.match(sql, /revoke insert, update, delete, truncate on table public\.profiles from anon/i);
    assert.match(sql, /revoke all on table public\.admin_audit_logs from anon/i);
    assert.doesNotMatch(sql, /for update\s+to/i);
    assert.doesNotMatch(sql, /for delete\s+to/i);
  });

  it("ensures docker-compose exposes only needed ports and isolates service role key", () => {
    const compose = fs.readFileSync(
      path.join(ROOT, "docker-compose.yml"),
      "utf8"
    );
    assert.match(compose, /APP_MODE:\s*storefront/);
    assert.match(compose, /APP_MODE:\s*admin/);
    assert.match(compose, /"3000:3000"/);
    assert.match(compose, /"127\.0\.0\.1:3001:3000"/);
    assert.match(compose, /internal:\s*true/);

    // Storefront block must not receive SUPABASE_SERVICE_ROLE_KEY
    const storefrontSection = compose.split("admin:")[0];
    assert.equal(
      storefrontSection.includes("SUPABASE_SERVICE_ROLE_KEY"),
      false
    );
  });

  it("ensures UI components and themes contain no CSS gradients", () => {
    const filesToCheck = [
      "src/lib/themes.ts",
      "src/components/ui/SafeImage.tsx",
      "src/components/public/storefront/ShopHero.tsx",
      "src/components/public/storefront/PromotionalBanner.tsx",
      "src/components/admin/AppearanceSection.tsx",
    ];

    for (const rel of filesToCheck) {
      const content = fs.readFileSync(path.join(ROOT, rel), "utf8");
      assert.equal(
        /bg-gradient-|linear-gradient\(|radial-gradient\(|conic-gradient\(/i.test(
          content
        ),
        false,
        `Unexpected CSS gradient found in ${rel}`
      );
    }
  });
});
