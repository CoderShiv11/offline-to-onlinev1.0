import { describe, it } from "node:test";
import assert from "node:assert/strict";
import {
  isSafeCssValueNoGradients,
  isValidEmail,
  isValidEmailOtpCode,
  isValidTotpCode,
  isValidUuid,
  parseClickPayload,
} from "../../src/lib/validation.ts";

describe("Type & Input Validation", () => {
  it("validates UUIDs, emails, OTPs, and TOTPs strictly", () => {
    assert.equal(
      isValidUuid("550e8400-e29b-41d4-a716-446655440000"),
      true
    );
    assert.equal(isValidUuid("not-a-uuid"), false);
    assert.equal(isValidUuid(12345), false);

    assert.equal(isValidEmail("admin@otosolutions.in"), true);
    assert.equal(isValidEmail("invalid-email"), false);

    assert.equal(isValidTotpCode("123456"), true);
    assert.equal(isValidTotpCode("12345"), false);
    assert.equal(isValidTotpCode("12345a"), false);

    assert.equal(isValidEmailOtpCode("123456"), true);
    assert.equal(isValidEmailOtpCode("12345678"), true);
    assert.equal(isValidEmailOtpCode("12"), false);
  });

  it("blocks CSS injection and all CSS gradient functions", () => {
    assert.equal(isSafeCssValueNoGradients("#FFFFFF"), true);
    assert.equal(isSafeCssValueNoGradients("rgb(15, 23, 42)"), true);
    assert.equal(
      isSafeCssValueNoGradients("linear-gradient(180deg, #fff, #000)"),
      false
    );
    assert.equal(
      isSafeCssValueNoGradients("radial-gradient(circle, #fff, #000)"),
      false
    );
    assert.equal(
      isSafeCssValueNoGradients("conic-gradient(#fff, #000)"),
      false
    );
    assert.equal(
      isSafeCssValueNoGradients("url(https://evil.example/x.png)"),
      false
    );
    assert.equal(isSafeCssValueNoGradients("#fff; background: red"), false);
  });

  it("parses click payloads safely", () => {
    const valid = parseClickPayload({
      linkId: "550e8400-e29b-41d4-a716-446655440000",
    });
    assert.equal(valid.ok, true);

    const invalid = parseClickPayload({ linkId: "'; DROP TABLE links;--" });
    assert.equal(invalid.ok, false);
  });
});
