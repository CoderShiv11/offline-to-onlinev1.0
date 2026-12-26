import { describe, it, afterEach } from "node:test";
import assert from "node:assert/strict";
import {
  getAppMode,
  isAdminSurfaceEnabled,
  isStorefrontSurfaceEnabled,
} from "../../src/lib/app-mode.ts";
import { assertRuntimeEnvForMode } from "../../src/lib/env.ts";

const ORIGINAL_ENV = { ...process.env };

afterEach(() => {
  process.env = { ...ORIGINAL_ENV };
});

describe("App Mode & Runtime Env Isolation", () => {
  it("isolates storefront and admin surfaces based on APP_MODE", () => {
    process.env.APP_MODE = "storefront";
    assert.equal(getAppMode(), "storefront");
    assert.equal(isStorefrontSurfaceEnabled(), true);
    assert.equal(isAdminSurfaceEnabled(), false);

    process.env.APP_MODE = "admin";
    assert.equal(getAppMode(), "admin");
    assert.equal(isStorefrontSurfaceEnabled(), false);
    assert.equal(isAdminSurfaceEnabled(), true);

    process.env.APP_MODE = "all";
    assert.equal(getAppMode(), "all");
    assert.equal(isStorefrontSurfaceEnabled(), true);
    assert.equal(isAdminSurfaceEnabled(), true);
  });

  it("rejects SUPABASE_SERVICE_ROLE_KEY in storefront mode", () => {
    process.env.APP_MODE = "storefront";
    process.env.NEXT_PUBLIC_SUPABASE_URL = "https://abc.supabase.co";
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY = "real-anon-key";
    process.env.SUPABASE_SERVICE_ROLE_KEY = "real-service-role-key";

    assert.throws(
      () => assertRuntimeEnvForMode(),
      /SUPABASE_SERVICE_ROLE_KEY must NOT be provided to the storefront/
    );

    delete process.env.SUPABASE_SERVICE_ROLE_KEY;
    assert.doesNotThrow(() => assertRuntimeEnvForMode());
  });
});
