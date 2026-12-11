function addField(list, label, value) {
  const term = document.createElement("dt");
  term.textContent = label;
  const description = document.createElement("dd");
  description.textContent = value ?? "Unavailable";
  list.append(term, description);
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
  addField(list, "SHA-256 fingerprint", certificate.fingerprint?.sha256);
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
  if (page.http) {
    addField(fields, "Protocol", "HTTP · No TLS");
    document.querySelector("#tls").hidden = true;
    return;
  }
  addField(fields, "TLS version", page.version);
  addField(fields, "Cipher suite", page.cipher);
  const algorithms = document.querySelector("#algorithms");
  addField(algorithms, "Key exchange", page.keyExchange);
  addField(algorithms, "Server handshake signature", page.signature);
  renderCertificates(page.certificates);
}

showConnection().catch(() => {
  document.querySelector("#status").textContent =
    "Unable to read this tab’s connection.";
});
