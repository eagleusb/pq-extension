# PQC

A Firefox desktop toolbar badge for the current page’s TLS version. Green means TLS 1.3, red shows an earlier version or `H` for plain HTTP, and gray means the version is unavailable. Pin **PQC** to the toolbar to see the badge. Hover for the negotiated cipher or click for the certificate chain and separate post-quantum key exchange and handshake signature results.

## Try it in Firefox

1. Download the packaged XPI or build it with `bun run package` (run `bun install --frozen-lockfile` first).
2. In Firefox 151 or newer, open `about:debugging#/runtime/this-firefox`, click **Load Temporary Add-on**, and select `PQC-0.1.4.xpi`. Firefox removes the temporary installation on restart.
3. Reload an HTTPS page. Compare the popup’s version and cipher with Firefox’s Page Info → Security. Open another site in a second tab to check that each badge follows its own page.
4. Try plain HTTP, a redirected page, and an internal page such as `about:preferences`. For an HTTP test, confirm that Firefox actually stayed on HTTP.

## Reading the results

The background page inspects top-level HTTP(S) requests, keeping only the current tab’s connection and its in-flight navigation in memory. It sends no data off-device. Cached pages, restricted pages, and failed handshakes may have no observable TLS metadata. Reload to capture a fresh observation. Unknown algorithm names remain visible for inspection.

**config** provides preference names to copy into Firefox’s configuration editor. Firefox exposes neither of these preference values through its standard extension APIs. A preference enables a capability. The popup reports the algorithms observed on the connection.

## Development

PQC supports Firefox desktop majors that were current on the stable channel at any point in the preceding six calendar months. For each PQC release, set the manifest minimum to the major that was current on the cutoff date and test the packaged XPI on that major and the latest stable major. For the December 10, 2026 build, the June 10 cutoff gives a support range of Firefox 151 through 162.

Edit the browser-native modules under `src/`. Use Bun 1.4.5 for dependency management and tasks. Run `bun test` for classification and navigation regression tests. Run `bun run package` for the unsigned XPI under `artifacts/`. The extension uses no runtime dependencies or build-time transpilation.
