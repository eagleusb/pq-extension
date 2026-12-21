import type { Connection, SecurityInfo } from "./types.ts";

// Firefox names these algorithms in nsNSSCallbacks.cpp and EnabledSignatureSchemes.h.
const KEY_EXCHANGE = {
  Yes: [
    "mlkem768x25519",
    "secp256r1mlkem768",
    "secp384r1mlkem1024",
    "mlkem1024",
    "xyber768d00",
  ],
  No: ["x25519", "P256", "P384", "P521", "FF 2048", "FF 3072"],
};

const SIGNATURE = {
  Yes: ["ML-DSA-44", "ML-DSA-65", "ML-DSA-87"],
  No: [
    "ECDSA-P256-SHA256",
    "ECDSA-P384-SHA384",
    "ECDSA-P521-SHA512",
    "ECDSA-SHA1",
    "RSA-PSS-SHA256",
    "RSA-PSS-SHA384",
    "RSA-PSS-SHA512",
    "RSA-PKCS1-SHA1",
    "RSA-PKCS1-SHA1MD5",
    "RSA-PKCS1-SHA256",
    "RSA-PKCS1-SHA384",
    "RSA-PKCS1-SHA512",
  ],
};

function classify(
  name: string | undefined,
  algorithms: Record<string, string[]>,
) {
  if (!name) {
    return "Unknown";
  }
  for (const [answer, names] of Object.entries(algorithms)) {
    if (names.includes(name)) {
      return `${answer} · ${name}`;
    }
  }
  return `Unknown · ${name}`;
}

export function describeConnection(
  url: string,
  info: SecurityInfo = {},
): Connection {
  const { hostname, protocol } = new URL(url);
  const versions: Record<string, string> = {
    TLSv1: "1.0",
    "TLSv1.1": "1.1",
    "TLSv1.2": "1.2",
    "TLSv1.3": "1.3",
  };
  return {
    hostname,
    http: protocol === "http:",
    version: versions[info.protocolVersion ?? ""] ?? null,
    cipher: info.cipherSuite,
    keyExchange: classify(info.keaGroupName, KEY_EXCHANGE),
    signature: classify(info.signatureSchemeName, SIGNATURE),
    certificates: info.certificates ?? [],
  };
}

export function toolbarState(connection: Connection | null) {
  const gray = "#525866";
  if (!connection) {
    return { text: "—", color: gray, title: "TLS details unavailable" };
  }
  const { hostname, http, version, cipher } = connection;
  if (http) {
    return {
      text: "H",
      color: "#ac2734",
      title: `${hostname} · HTTP · No TLS`,
    };
  }
  let color = gray;
  if (version) {
    color = version === "1.3" ? "#167647" : "#ac2734";
  }
  return {
    text: version ?? "—",
    color,
    title: [
      hostname,
      version ? `TLS ${version}` : "TLS version unavailable",
      cipher ?? "Cipher unavailable",
    ].join(" · "),
  };
}
