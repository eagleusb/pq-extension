function addField(list, label, value) {
  const term = document.createElement("dt");
  term.textContent = label;
  const description = document.createElement("dd");
  description.textContent = value ?? "Unavailable";
  list.append(term, description);
  return description;
}

function addAlgorithm(list, label, result) {
  const separator = result.indexOf(" · ");
  const answer = separator === -1 ? result : result.slice(0, separator);
  const field = addField(
    list,
    label,
    separator === -1 ? "" : result.slice(separator + 3),
  );
  const badge = document.createElement("wa-badge");
  badge.textContent = answer;
  badge.dataset.tone =
    answer === "Yes" ? "positive" : answer === "No" ? "negative" : "neutral";
  field.append(badge);
}

function formatDate(timestamp) {
  if (!Number.isFinite(timestamp)) return;
  return new Date(timestamp).toUTCString();
}

function certificateDetails(certificate, subjectLink) {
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

function certificateCommonName(subject) {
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

function renderCertificates([leaf, ...issuers]) {
  const container = document.querySelector("#leaf");
  if (!leaf) {
    container.textContent = "Certificate unavailable";
    return;
  }
  const commonName = certificateCommonName(leaf.subject ?? "");
  let link;

  if (commonName) {
    const url = new URL("https://ctlogs.dev/search");
    url.searchParams.set("q", commonName);
    link = document
      .querySelector("#ct-logs-link")
      .content.firstElementChild.cloneNode(true);
    link.href = url.href;
  }

  container.append(certificateDetails(leaf, link));
  const chain = document.querySelector("#chain");
  for (const issuer of issuers) chain.append(certificateDetails(issuer));
  chain.hidden = issuers.length === 0;
}

function renderConnection(page) {
  document.querySelector("#hostname").textContent = page.hostname;
  const fields = document.querySelector("#connection");
  const protocol = document.querySelector("#protocol");
  if (page.http) {
    protocol.textContent = "HTTP · No TLS";
    protocol.dataset.tone = "negative";
    fields.hidden = true;
    document.querySelector("#tls").hidden = true;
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
  const algorithms = document.querySelector("#algorithms");
  addAlgorithm(algorithms, "Key Exchange", page.keyExchange);
  addAlgorithm(algorithms, "Server Signature", page.signature);
  renderCertificates(page.certificates);
}

async function showConnection() {
  const status = document.querySelector("#status");

  try {
    const [tab] = await browser.tabs.query({
      active: true,
      currentWindow: true,
    });
    const page =
      tab &&
      (await browser.runtime.sendMessage({
        type: "connection",
        tabId: tab.id,
      }));

    if (!page) {
      status.textContent =
        "TLS details unavailable. Reload an HTTP or HTTPS page to inspect its connection.";
      return;
    }

    renderConnection(page);
    status.hidden = true;
    document.querySelector("main").hidden = false;
  } catch {
    status.textContent = "Unable to read this tab’s connection.";
  }
}

// Firefox sizes the popup from its contents. Reveal it once the initial
// layout has its connection details, component markup, and final fonts.
await Promise.allSettled([
  document.fonts.load("13px Geist"),
  document.fonts.load('12px "Geist Mono"'),
  showConnection(),
]);
await Promise.allSettled(
  Array.from(
    document.querySelectorAll("wa-button, wa-badge"),
    (component) => component.updateComplete,
  ),
);
document.body.classList.remove("popup-loading");
