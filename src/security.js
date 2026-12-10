const KEY_EXCHANGE = {
  Yes: [
    "mlkem768x25519", "X25519MLKEM768", "SecP256r1MLKEM768",
    "SecP384r1MLKEM1024", "ML-KEM-1024", "xyber768d00",
  ],
  No: [
    "x25519", "x448", "P256", "P384", "P521", "secp256r1", "secp384r1",
    "secp521r1", "FF 2048", "FF 3072", "ffdhe2048", "ffdhe3072",
  ],
};

const SIGNATURE = {
  Yes: ["ML-DSA-44", "ML-DSA-65", "ML-DSA-87"],
  No: [
    "ECDSA-P256-SHA256", "ECDSA-P384-SHA384", "ECDSA-P521-SHA512",
    "ecdsa_secp256r1_sha256", "ecdsa_secp384r1_sha384", "ecdsa_secp521r1_sha512",
    "ECDSA-SHA1", "Ed25519", "Ed448",
    "RSA-PSS-SHA256", "RSA-PSS-SHA384", "RSA-PSS-SHA512",
    "rsa_pss_rsae_sha256", "rsa_pss_rsae_sha384", "rsa_pss_rsae_sha512",
    "RSA-PKCS1-SHA1", "RSA-PKCS1-SHA1MD5", "RSA-PKCS1-SHA256",
    "RSA-PKCS1-SHA384", "RSA-PKCS1-SHA512",
  ],
};

function normalizeName(name) {
  return name.toLowerCase().replace(/[-_]/g, "");
}

function classify(name, algorithms) {
  if (!name) return "Unknown";
  const key = normalizeName(name);
  for (const [answer, names] of Object.entries(algorithms)) {
    if (names.some((alias) => normalizeName(alias) === key)) return `${answer} · ${name}`;
  }
  return `Unknown · ${name}`;
}

export function describeConnection(url, info = {}) {
  const { hostname, protocol } = new URL(url);
  const versions = { TLSv1: "1.0", "TLSv1.1": "1.1", "TLSv1.2": "1.2", "TLSv1.3": "1.3" };
  return {
    hostname,
    http: protocol === "http:",
    version: versions[info.protocolVersion] ?? null,
    cipher: info.cipherSuite,
    keyExchange: classify(info.keaGroupName, KEY_EXCHANGE),
    signature: classify(info.signatureSchemeName, SIGNATURE),
    certificates: info.certificates ?? [],
  };
}

export function toolbarState(connection) {
  const gray = "#525866";
  if (!connection) return { text: "—", color: gray, title: "TLS details unavailable" };
  const { hostname, http, version, cipher } = connection;
  if (http) return { text: "H", color: "#ac2734", title: hostname + " · HTTP · No TLS" };
  let color = gray;
  if (version) color = version === "1.3" ? "#167647" : "#ac2734";
  return {
    text: version ?? "—",
    color,
    title: [hostname, version ? "TLS " + version : "TLS version unavailable", cipher ?? "Cipher unavailable"].join(" · "),
  };
}
