import { expect, test } from "bun:test";
import { cp, mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { strFromU8, unzipSync } from "fflate";
import { packageExtension } from "../scripts/package.ts";

const buildTime = new Date("2026-01-02T03:04:05Z");

test("packages a reproducible, self-contained extension", async () => {
  const first = await packageExtension(buildTime);
  expect(await packageExtension(buildTime)).toEqual(first);
  const files = unzipSync(first);
  expect(strFromU8(files["config.js"])).toMatch(
    /[a-f0-9]{4,} - 2026-01-02 03:04:05 UTC/,
  );
  expect(Object.keys(files).sort()).toEqual(
    [
      "background.html",
      "background.js",
      "config.html",
      "config.js",
      "fonts/geist-mono.woff2",
      "fonts/geist.woff2",
      "icon.svg",
      "icons.svg",
      "licenses/@fontsource-variable/geist/LICENSE",
      "licenses/@fontsource/geist-mono/LICENSE",
      "manifest.json",
      "popup.css",
      "popup.html",
      "popup.js",
    ].sort(),
  );
  const manifest = JSON.parse(strFromU8(files["manifest.json"]));
  expect(manifest.background.page).toBe("background.html");
  expect(manifest.browser_action.default_popup).toBe("popup.html");
  for (const page of ["background", "popup", "config"]) {
    expect(strFromU8(files[`${page}.html`])).toContain(`src="${page}.js"`);
    expect(
      new Bun.Transpiler({ loader: "js" }).scanImports(
        strFromU8(files[`${page}.js`]),
      ),
    ).toEqual([]);
  }
  expect(strFromU8(files["background.js"])).toContain("getSecurityInfo");
});

test("rejects a broken entry before producing an archive", async () => {
  const fixture = await mkdtemp(join(tmpdir(), "pqc-package-"));
  try {
    await cp(join(import.meta.dir, "../src"), fixture, { recursive: true });
    expect(await packageExtension(buildTime, fixture)).toEqual(
      await packageExtension(buildTime),
    );
    await Bun.write(
      join(fixture, "background.ts"),
      'import "./missing-module.ts";',
    );
    await expect(packageExtension(buildTime, fixture)).rejects.toThrow();
  } finally {
    await rm(fixture, { recursive: true, force: true });
  }
});
