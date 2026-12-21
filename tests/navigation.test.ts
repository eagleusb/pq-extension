import { test } from "bun:test";
import assert from "node:assert/strict";

import type { Connection, SecurityInfo } from "../src/types.ts";

interface Page {
  tabId: number;
  requestId: string;
  url: string;
  frameId: number;
}
function event<T extends (...args: never[]) => unknown>() {
  let registered: T | undefined;
  let requestFilter: { types: string[] } | undefined;
  let requestOptions: string[] | undefined;
  return {
    get listener(): T {
      if (!registered) {
        throw new Error("Missing listener");
      }
      return registered;
    },
    get filter() {
      if (!requestFilter) {
        throw new Error("Missing filter");
      }
      return requestFilter;
    },
    get options() {
      if (!requestOptions) {
        throw new Error("Missing options");
      }
      return requestOptions;
    },
    addListener(listener: T, filter: { types: string[] }, options: string[]) {
      registered = listener;
      requestFilter = filter;
      requestOptions = options;
    },
  };
}
const info = {
  protocolVersion: "TLSv1.3",
  certificates: [{ subject: "CN=final.test" }],
};
const network = {
  onBeforeRequest: event<(page: Page) => void>(),
  onHeadersReceived: event<(page: Page) => Promise<Record<string, never>>>(),
  onErrorOccurred: event<(page: Page) => void>(),
  getSecurityInfo: async (): Promise<SecurityInfo> => info,
};
const navigation = {
  onBeforeNavigate: event<(page: Page) => void>(),
  onCommitted: event<(page: Page) => void>(),
};
const stub = {
  browserAction: {
    setTitle() {},
    setBadgeText() {},
    setBadgeBackgroundColor() {},
  },
  runtime: {
    onMessage:
      event<(message: unknown) => Promise<Connection | null> | undefined>(),
  },
  tabs: { onRemoved: event<(tabId: number) => void>() },
  webRequest: network,
  webNavigation: navigation,
};
globalThis.browser = stub as unknown as typeof browser;
await import("../src/background.ts");

function request(tabId: number, requestId: string, url: string) {
  return { tabId, requestId, url, frameId: 0 };
}

function read(tabId: number) {
  return stub.runtime.onMessage.listener({ type: "connection", tabId });
}

async function receive(page: Page) {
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
  assert.equal((await read(1))?.hostname, "final.test");
  assert.deepEqual((await read(1))?.certificates, info.certificates);

  const other = request(2, "b", "http://other.test/");
  await receive(other);
  navigation.onCommitted.listener(other);
  navigation.onCommitted.listener({ ...other, frameId: 1 });
  assert.equal((await read(2))?.http, true);
  assert.equal((await read(1))?.version, "1.3");
});

test("late TLS results cannot replace a newer navigation, even to the same URL", async () => {
  const old = request(3, "old", "https://reload.test/");
  let finish: (value: SecurityInfo) => void = () => {};
  network.getSecurityInfo = () =>
    new Promise<SecurityInfo>((resolve) => {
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
  assert.equal((await read(3))?.version, "1.2");
});

test("failed, restricted and unobserved loads clear previous details", async () => {
  const page = request(4, "failed", "https://error.test/");
  navigation.onBeforeNavigate.listener(page);
  network.onBeforeRequest.listener(page);
  network.onErrorOccurred.listener(page);
  assert.equal(await read(4), null);
  navigation.onCommitted.listener(page);
  assert.equal((await read(4))?.version, null);
  navigation.onCommitted.listener({ ...page, url: "about:preferences" });
  assert.equal(await read(4), null);
  stub.tabs.onRemoved.listener(1);
  assert.equal(await read(1), null);
});

test("an unrelated commit leaves the next page's pending TLS details available", async () => {
  const earlier = request(5, "earlier", "https://earlier.test/");
  const next = request(5, "next", "https://next.test/");
  network.getSecurityInfo = async () => info;
  await receive(next);
  navigation.onCommitted.listener(earlier);
  assert.equal((await read(5))?.version, null);
  navigation.onCommitted.listener(next);
  assert.equal((await read(5))?.hostname, "next.test");
  assert.equal((await read(5))?.version, "1.3");
});

test("malformed connection requests are ignored", () => {
  for (const message of [
    null,
    {},
    { type: "connection" },
    { type: "connection", tabId: "1" },
    { type: "other", tabId: 1 },
  ]) {
    assert.equal(stub.runtime.onMessage.listener(message), undefined);
  }
});
