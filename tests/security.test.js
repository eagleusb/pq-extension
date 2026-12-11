import { test } from "bun:test";
import assert from "node:assert/strict";
import { describeConnection, toolbarState } from "../src/security.js";

const url = "https://example.org/";
const tls = {
  protocolVersion: "TLSv1.3",
  cipherSuite: "TLS_AES_128_GCM_SHA256",
};

test("TLS 1.3 badge is independent of post-quantum negotiation", () => {
  for (const [group, answer] of [
    ["x25519", "No"],
    ["mlkem768x25519", "Yes"],
    ["P256", "No"],
  ]) {
    const page = describeConnection(url, {
      ...tls,
      keaGroupName: group,
      signatureSchemeName: "RSA-PSS-SHA256",
    });
    assert.equal(page.keyExchange, `${answer} · ${group}`);
    assert.equal(page.signature, "No · RSA-PSS-SHA256");
    assert.deepEqual(toolbarState(page), {
      text: "1.3",
      color: "#167647",
      title: "example.org · TLS 1.3 · TLS_AES_128_GCM_SHA256",
    });
  }
});

test("post-quantum signature and unknown groups are classified independently", () => {
  const page = describeConnection(url, {
    keaGroupName: "future-MLKEM",
    signatureSchemeName: "ML-DSA-65",
  });
  assert.equal(page.keyExchange, "Unknown · future-MLKEM");
  assert.equal(page.signature, "Yes · ML-DSA-65");
  assert.equal(describeConnection(url).signature, "Unknown");
});

test("badge distinguishes older TLS, HTTP and missing metadata", () => {
  const older = toolbarState(
    describeConnection(url, { protocolVersion: "TLSv1.2" }),
  );
  assert.equal(older.text, "1.2");
  assert.match(older.title, /Cipher unavailable/);
  const http = toolbarState(describeConnection("http://example.org"));
  assert.equal(http.color, older.color);
  assert.equal(http.text, "H");
  assert.match(http.title, /HTTP · No TLS/);
  assert.equal(toolbarState(describeConnection(url)).text, "—");
  assert.equal(toolbarState(null).text, "—");
});
