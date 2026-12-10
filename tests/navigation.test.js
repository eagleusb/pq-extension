import { test } from "bun:test";
import assert from "node:assert/strict";

function event() {
  return {
    addListener(listener, filter, options) {
      Object.assign(this, { listener, filter, options });
    },
  };
}

const info = {
  protocolVersion: "TLSv1.3",
  certificates: [{ subject: "CN=final.test" }],
};
const network = {
  onBeforeRequest: event(),
  onHeadersReceived: event(),
  onErrorOccurred: event(),
  getSecurityInfo: async () => info,
};
const navigation = { onBeforeNavigate: event(), onCommitted: event() };
globalThis.browser = {
  browserAction: {
    setTitle() {},
    setBadgeText() {},
    setBadgeBackgroundColor() {},
  },
  runtime: { onMessage: event() },
  tabs: { onRemoved: event() },
  webRequest: network,
  webNavigation: navigation,
};
await import("../src/background.js");

function request(tabId, requestId, url) {
  return { tabId, requestId, url, frameId: 0 };
}

function read(tabId) {
  return browser.runtime.onMessage.listener({ type: "connection", tabId });
}

async function receive(page) {
  network.onBeforeRequest.listener(page);
  await network.onHeadersReceived.listener(page);
}

test("only the committed redirect destination is exposed; tabs are isolated", async () => {
  assert.deepEqual(network.onHeadersReceived.filter.types, ["main_frame"]);
  assert.deepEqual(network.onHeadersReceived.options, ["blocking"]);
  const first = request(1, "a", "https://first.test/");
  const final = { ...first, url: "https://final.test/" };
  navigation.onBeforeNavigate.listener(first);
  await receive(first);
  await receive(final);
  assert.equal(await read(1), null);
  navigation.onCommitted.listener(final);
  assert.equal((await read(1)).hostname, "final.test");
  assert.deepEqual((await read(1)).certificates, info.certificates);

  const other = request(2, "b", "http://other.test/");
  await receive(other);
  navigation.onCommitted.listener(other);
  navigation.onCommitted.listener({ ...other, frameId: 1 });
  assert.equal((await read(2)).http, true);
  assert.equal((await read(1)).version, "1.3");
});

test("late TLS results cannot replace a newer navigation, even to the same URL", async () => {
  const old = request(3, "old", "https://reload.test/");
  let finish;
  network.getSecurityInfo = () =>
    new Promise((resolve) => {
      finish = resolve;
    });
  navigation.onBeforeNavigate.listener(old);
  network.onBeforeRequest.listener(old);
  const headers = network.onHeadersReceived.listener(old);
  const current = { ...old, requestId: "new" };
  navigation.onBeforeNavigate.listener(current);
  network.getSecurityInfo = async () => ({ protocolVersion: "TLSv1.2" });
  await receive(current);
  finish(info);
  await headers;
  navigation.onCommitted.listener(current);
  assert.equal((await read(3)).version, "1.2");
});

test("failed, restricted and unobserved loads clear previous details", async () => {
  const page = request(4, "failed", "https://error.test/");
  navigation.onBeforeNavigate.listener(page);
  network.onBeforeRequest.listener(page);
  network.onErrorOccurred.listener(page);
  assert.equal(await read(4), null);
  navigation.onCommitted.listener(page);
  assert.equal((await read(4)).version, null);
  navigation.onCommitted.listener({ ...page, url: "about:preferences" });
  assert.equal(await read(4), null);
  browser.tabs.onRemoved.listener(1);
  assert.equal(await read(1), null);
});

test("an unrelated commit leaves the next page's pending TLS details available", async () => {
  const earlier = request(5, "earlier", "https://earlier.test/");
  const next = request(5, "next", "https://next.test/");
  network.getSecurityInfo = async () => info;
  await receive(next);
  navigation.onCommitted.listener(earlier);
  assert.equal((await read(5)).version, null);
  navigation.onCommitted.listener(next);
  assert.equal((await read(5)).hostname, "next.test");
  assert.equal((await read(5)).version, "1.3");
});
