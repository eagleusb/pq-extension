export interface Certificate {
  subject?: string;
  issuer?: string;
  validity?: { start?: number; end?: number };
  fingerprint?: { sha256?: string };
}
export interface SecurityInfo {
  protocolVersion?: string;
  cipherSuite?: string;
  keaGroupName?: string;
  signatureSchemeName?: string;
  certificates?: Certificate[];
}
export interface Connection {
  hostname: string;
  http: boolean;
  version: string | null;
  cipher?: string;
  keyExchange: string;
  signature: string;
  certificates: Certificate[];
}
export interface PendingRequest {
  requestId: string;
  url: string;
  connection?: Connection;
}
export interface ConnectionMessage {
  type: "connection";
  tabId: number;
}
