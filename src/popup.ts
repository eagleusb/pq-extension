import { element } from "./dom.ts";
import type { Certificate, Connection, ConnectionMessage } from "./types.ts";

function addField(list: HTMLElement, label: string, value?: string) {
  const term = document.createElement("dt");
  term.textContent = label;
  const description = document.createElement("dd");
  description.textContent = value ?? "Unavailable";
  list.append(term, description);
  return description;
}

function addAlgorithm(list: HTMLElement, label: string, result: string) {
  const separator = result.indexOf(" · ");
  const answer = separator === -1 ? result : result.slice(0, separator);
  const field = addField(
    list,
    label,
    separator === -1 ? "" : result.slice(separator + 3),
  );
  const badge = document.createElement("span");
  badge.className = "badge";
  badge.textContent = answer;
  badge.dataset.tone =
    answer === "Yes" ? "positive" : answer === "No" ? "negative" : "neutral";
  field.append(badge);
}

function formatDate(timestamp?: number) {
  if (timestamp === undefined || !Number.isFinite(timestamp)) {
    return;
  }
  return new Date(timestamp).toUTCString();
}

function certificateDetails(
  certificate: Certificate,
  subjectLink?: HTMLElement,
) {
  const list = document.createElement("dl");
  const subject = addField(list, "Subject", certificate.subject);

  if (subjectLink) {
    subject.append(subjectLink);
  }

  addField(list, "Issuer", certificate.issuer);
  addField(list, "Valid From", formatDate(certificate.validity?.start));
  addField(list, "Valid Until", formatDate(certificate.validity?.end));
  addField(
    list,
    "SHA-256 Fingerprint",
    certificate.fingerprint?.sha256,
  ).className = "fingerprint";
  return list;
}

function certificateCommonName(subject: string) {
  // Match whole attributes so commas and plus signs inside values stay intact.
  const attributes =
    /(?:^|[,;+])\s*([\w.]+)\s*=\s*("(?:\\.|[^"\\])*"|(?:\\.|[^",;+\\])*)/gs;
  const escapedCharacters = /(?:\\[\da-f]{2})+|\\(.)/gis;

  for (const [, type, rawValue] of subject.matchAll(attributes)) {
    if (type.toUpperCase() !== "CN" && type !== "2.5.4.3") {
      continue;
    }

    const value = rawValue.startsWith('"')
      ? rawValue.slice(1, -1)
      : rawValue.trimEnd();
    return value.replace(escapedCharacters, (sequence, character) => {
      if (character !== undefined) {
        return character;
      }

      const octets = sequence.slice(1).split("\\");
      const bytes = Uint8Array.from(octets, (octet) =>
        Number.parseInt(octet, 16),
      );
      return new TextDecoder().decode(bytes);
    });
  }
}

function renderCertificates([leaf, ...issuers]: Certificate[]) {
  const container = element("#leaf");
  if (!leaf) {
    container.textContent = "Certificate unavailable";
    return;
  }
  const commonName = certificateCommonName(leaf.subject ?? "");
  let link: HTMLAnchorElement | undefined;

  if (commonName) {
    const url = new URL("https://ctlogs.dev/search");
    url.searchParams.set("q", commonName);
    const clone =
      element<HTMLTemplateElement>(
        "#ct-logs-link",
      ).content.firstElementChild?.cloneNode(true);
    if (!(clone instanceof HTMLAnchorElement)) {
      throw new Error("Missing certificate link");
    }
    link = clone;
    link.href = url.href;
  }

  container.append(certificateDetails(leaf, link));
  const chain = element("#chain");
  for (const issuer of issuers) {
    chain.append(certificateDetails(issuer));
  }
  chain.hidden = issuers.length === 0;
}

function renderConnection(page: Connection) {
  element("#hostname").textContent = page.hostname;
  const fields = element("#connection");
  const protocol = element("#protocol");
  if (page.http) {
    protocol.textContent = "HTTP · No TLS";
    protocol.dataset.tone = "negative";
    fields.hidden = true;
    element("#tls").hidden = true;
    return;
  }
  protocol.textContent = page.version
    ? `TLS ${page.version}`
    : "TLS version unavailable";
  protocol.dataset.tone = !page.version
    ? "neutral"
    : page.version === "1.3"
      ? "positive"
      : "negative";
  addField(fields, "Cipher Suite", page.cipher);
  const algorithms = element("#algorithms");
  addAlgorithm(algorithms, "Key Exchange", page.keyExchange);
  addAlgorithm(algorithms, "Server Signature", page.signature);
  renderCertificates(page.certificates);
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null;
}

function isCertificate(value: unknown): value is Certificate {
  if (!isRecord(value)) {
    return false;
  }

  const { subject, issuer, validity, fingerprint } = value;
  if (validity !== undefined && !isRecord(validity)) {
    return false;
  }

  if (fingerprint !== undefined && !isRecord(fingerprint)) {
    return false;
  }

  return (
    (subject === undefined || typeof subject === "string") &&
    (issuer === undefined || typeof issuer === "string") &&
    (validity === undefined ||
      ((validity.start === undefined || typeof validity.start === "number") &&
        (validity.end === undefined || typeof validity.end === "number"))) &&
    (fingerprint === undefined ||
      fingerprint.sha256 === undefined ||
      typeof fingerprint.sha256 === "string")
  );
}

function isConnection(value: unknown): value is Connection {
  if (!isRecord(value)) {
    return false;
  }

  return (
    typeof value.hostname === "string" &&
    typeof value.http === "boolean" &&
    (value.version === null || typeof value.version === "string") &&
    (value.cipher === undefined || typeof value.cipher === "string") &&
    typeof value.keyExchange === "string" &&
    typeof value.signature === "string" &&
    Array.isArray(value.certificates) &&
    value.certificates.every(isCertificate)
  );
}

async function showConnection() {
  const status = element("#status");

  try {
    const [tab] = await browser.tabs.query({
      active: true,
      currentWindow: true,
    });
    const page: unknown =
      tab?.id !== undefined
        ? await browser.runtime.sendMessage({
            type: "connection",
            tabId: tab.id,
          } satisfies ConnectionMessage)
        : null;

    if (!isConnection(page)) {
      status.textContent =
        "TLS details unavailable. Reload an HTTP or HTTPS page to inspect its connection.";
      return;
    }

    renderConnection(page);
    status.hidden = true;
    element("main").hidden = false;
  } catch {
    status.textContent = "Unable to read this tab’s connection.";
  }
}

// Firefox sizes the popup from its contents. Reveal it once the initial
// layout has its connection details and final fonts.
await Promise.allSettled([
  document.fonts.load("13px Geist"),
  document.fonts.load('12px "Geist Mono"'),
  showConnection(),
]);
document.body.classList.remove("popup-loading");
