## Overview

```mermaid
flowchart TD
    page["Open a page in Firefox"] --> inspect["PQC checks the main page’s connection"]
    inspect --> badge["Toolbar badge shows TLS version, HTTP, or unknown"]
    badge -->|Hover| cipher["See the negotiated cipher when available"]
    badge -->|Click| details["See the domain, certificates, and post-quantum details"]
```

- Pin **PQC** to the Firefox toolbar. Green means TLS 1.3. Red shows an earlier TLS version or `H` for plain HTTP. Gray means connection details are unavailable.
- Hover for the negotiated cipher suite. Click for the domain, certificate chain, and handshake details.
- Connection data stays in memory on your device.

## Screenshots

PQC in light and dark modes. The connection details use sample data. Select either image to view it at full size.

<p align="center">
  <a href="assets/screenshots/popup-themes.png">
    <img src="assets/screenshots/popup-themes.png" alt="PQC connection details in light and dark modes showing TLS, post-quantum protection, and the CT Logs arrow next to the certificate subject" width="720">
  </a>
</p>

<p align="center">
  <a href="assets/screenshots/config-themes.png">
    <img src="assets/screenshots/config-themes.png" alt="PQC Config in light and dark modes with five stacked Firefox preference rows and aligned copy buttons" width="720">
  </a>
</p>

## Post-Quantum

- The popup reports post-quantum key exchange and server handshake signatures separately. Unrecognized algorithms appear as **Unknown** alongside their names.
- Open **Config** and choose **Open about:config**. If Firefox blocks direct access, use **Copy Address and Open New Tab**, then paste and press Enter. Reopen Config to copy any preference name and search for its existing value.

```text
security.tls.enable_mlkem1024
security.tls.enable_mldsa
security.tls.enable_kyber
network.http.http3.enable_kyber
media.webrtc.enable_pq_hybrid_kex
```

## Development

1. From the repository root, install dependencies, test, and package with Bun 1.4.5.

   ```sh
   bun install --frozen-lockfile
   bun run typecheck
   bun run check
   bun test
   bun run package
   ```

   `typecheck` checks TypeScript; `check` runs Biome and type checking. Firefox loads the generated XPI, so run `bun run package` again and reload the temporary add-on after changes.

   Packaging uses the current Git commit and UTC build time for the Config footer. Set `SOURCE_DATE_EPOCH` to a fixed Unix timestamp in seconds for reproducible builds.

   Use `bun run lint` for linting alone and `bun run format` to apply formatting.

2. Open `about:debugging#/runtime/this-firefox`, choose **Load Temporary Add-on**, and select `artifacts/PQC-0.1.5.xpi`. Reload an HTTPS page to inspect it.
3. For each release, set the minimum to the Firefox desktop major that was stable six calendar months earlier. Test that major and the latest stable major (151 and 162 for PQC 0.1.5).
