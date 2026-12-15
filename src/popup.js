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

function certificateDetails(certificate) {
  const list = document.createElement("dl");
  addField(list, "Subject", certificate.subject);
  addField(list, "Issuer", certificate.issuer);
  addField(list, "Valid from", formatDate(certificate.validity?.start));
  addField(list, "Valid until", formatDate(certificate.validity?.end));
  addField(
    list,
    "SHA-256 fingerprint",
    certificate.fingerprint?.sha256,
  ).className = "fingerprint";
  return list;
}

function renderCertificates([leaf, ...issuers]) {
  const container = document.querySelector("#leaf");
  if (!leaf) {
    container.textContent = "Certificate unavailable";
    return;
  }
  container.append(certificateDetails(leaf));
  const chain = document.querySelector("#chain");
  for (const issuer of issuers) chain.append(certificateDetails(issuer));
  chain.hidden = issuers.length === 0;
}

async function showConnection() {
  const [tab] = await browser.tabs.query({ active: true, currentWindow: true });
  const page = await browser.runtime.sendMessage({
    type: "connection",
    tabId: tab.id,
  });
  if (!page) {
    document.querySelector("#status").textContent =
      "TLS details unavailable. Reload an HTTP or HTTPS page to inspect its connection.";
    return;
  }
  document.querySelector("#status").hidden = true;
  document.querySelector("main").hidden = false;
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
  addField(fields, "Cipher suite", page.cipher);
  const algorithms = document.querySelector("#algorithms");
  addAlgorithm(algorithms, "Key exchange", page.keyExchange);
  addAlgorithm(algorithms, "Server signature", page.signature);
  renderCertificates(page.certificates);
}

showConnection().catch(() => {
  document.querySelector("#status").textContent =
    "Unable to read this tab’s connection.";
});
