import { describeConnection, toolbarState } from "./security.ts";
import type {
  Connection,
  ConnectionMessage,
  PendingRequest,
  SecurityInfo,
} from "./types.ts";

const mainPages: browser.webRequest.RequestFilter = {
  urls: ["http://*/*", "https://*/*"],
  types: ["main_frame"],
};
const pending = new Map<number, PendingRequest>();
const displayed = new Map<number, Connection>();

function paint(connection: Connection | null, tabId?: number) {
  const { color, text, title } = toolbarState(connection);
  const target = tabId === undefined ? {} : { tabId };
  return Promise.all([
    browser.browserAction.setBadgeBackgroundColor({ ...target, color }),
    browser.browserAction.setBadgeText({ ...target, text }),
    browser.browserAction.setTitle({ ...target, title }),
  ]);
}

function display(tabId: number, connection: Connection | null) {
  if (connection) {
    displayed.set(tabId, connection);
  } else {
    displayed.delete(tabId);
  }
  // A tab can close between the network event and the toolbar update.
  void paint(connection, tabId).catch(() => {});
}

function pageUrl(url: string) {
  return url.split("#")[0];
}

browser.webNavigation.onBeforeNavigate.addListener(
  ({ tabId, frameId, url }) => {
    if (frameId !== 0) {
      return;
    }
    if (pending.get(tabId)?.url !== pageUrl(url)) {
      pending.delete(tabId);
    }
    display(tabId, null);
  },
);

browser.webRequest.onBeforeRequest.addListener(({ tabId, requestId, url }) => {
  if (tabId < 0) {
    return;
  }
  pending.set(tabId, { requestId, url: pageUrl(url) });
}, mainPages);

browser.webRequest.onHeadersReceived.addListener(
  async ({ tabId, requestId, url }) => {
    const request = pending.get(tabId);
    if (request?.requestId !== requestId || request.url !== pageUrl(url)) {
      return {};
    }
    let info: SecurityInfo | undefined;
    if (url.startsWith("https:")) {
      try {
        info = await browser.webRequest.getSecurityInfo(requestId, {
          certificateChain: true,
        });
      } catch {
        // Firefox may have no handshake data for a cached response.
      }
    }
    request.connection = describeConnection(url, info);
    return {};
  },
  mainPages,
  ["blocking"],
);

browser.webNavigation.onCommitted.addListener(({ tabId, frameId, url }) => {
  if (frameId !== 0) {
    return;
  }
  const request = pending.get(tabId);
  const matches = request?.url === pageUrl(url);
  if (matches) {
    pending.delete(tabId);
  }
  if (!/^https?:/.test(url)) {
    display(tabId, null);
    return;
  }
  const connection = matches ? request.connection : null;
  display(tabId, connection ?? describeConnection(url));
});

browser.webRequest.onErrorOccurred.addListener(({ tabId, requestId }) => {
  if (pending.get(tabId)?.requestId === requestId) {
    pending.delete(tabId);
  }
}, mainPages);

browser.tabs.onRemoved.addListener((tabId) => {
  pending.delete(tabId);
  displayed.delete(tabId);
});

function isConnectionMessage(message: unknown): message is ConnectionMessage {
  return (
    typeof message === "object" &&
    message !== null &&
    "type" in message &&
    message.type === "connection" &&
    "tabId" in message &&
    typeof message.tabId === "number"
  );
}

browser.runtime.onMessage.addListener((message: unknown) => {
  if (isConnectionMessage(message)) {
    return Promise.resolve(displayed.get(message.tabId) ?? null);
  }
});

void paint(null);
