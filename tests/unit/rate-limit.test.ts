import { describe, it } from "node:test";
import assert from "node:assert/strict";
import {
  buildRateLimitHeaders,
  checkCompoundingRateLimit,
  getClientIpFromHeaders,
  type RateLimitPolicy,
} from "../../src/lib/rate-limit.ts";

describe("Compounding Rate Limiter", () => {
  it("allows requests within window and compounds block duration on repeated strikes", () => {
    const policy: RateLimitPolicy = {
      name: `test_policy_${Date.now()}`,
      windowMs: 60_000,
      maxRequests: 2,
      baseBlockMs: 10_000,
      maxBlockMs: 40_000,
      strikeDecayMs: 300_000,
    };

    const key = "192.0.2.10";

    const r1 = checkCompoundingRateLimit(key, policy);
    assert.equal(r1.allowed, true);
    assert.equal(r1.remaining, 1);

    const r2 = checkCompoundingRateLimit(key, policy);
    assert.equal(r2.allowed, true);
    assert.equal(r2.remaining, 0);

    // 3rd request triggers strike 1 -> 10s block
    const r3 = checkCompoundingRateLimit(key, policy);
    assert.equal(r3.allowed, false);
    assert.equal(r3.strikes, 1);
    assert.equal(r3.retryAfterSeconds, 10);

    const headers = buildRateLimitHeaders(r3);
    assert.equal(headers["Retry-After"], "10");
    assert.equal(headers["X-RateLimit-Strikes"], "1");
    assert.equal(headers["X-RateLimit-Remaining"], "0");
  });

  it("extracts client IP in strict header precedence order", () => {
    const h1 = new Headers({
      "x-vercel-forwarded-for": "203.0.113.5, 10.0.0.1",
      "x-real-ip": "198.51.100.2",
    });
    assert.equal(getClientIpFromHeaders(h1), "203.0.113.5");

    const h2 = new Headers({
      "x-real-ip": "198.51.100.2",
      "x-forwarded-for": "192.0.2.1",
    });
    assert.equal(getClientIpFromHeaders(h2), "198.51.100.2");

    const h3 = new Headers();
    assert.equal(getClientIpFromHeaders(h3), "unknown");
  });
});
