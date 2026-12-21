import { mkdir } from "node:fs/promises";
import { join } from "node:path";
import { $ } from "bun";
import { zipSync } from "fflate";

const root = join(import.meta.dir, "..");

const staticAssets = [
  "manifest.json",
  "background.html",
  "popup.html",
  "config.html",
  "popup.css",
  "icon.svg",
  "icons.svg",
];

export async function packageExtension(
  buildTime: Date,
  source = join(root, "src"),
): Promise<Uint8Array> {
  const hash = (await $`git rev-parse --short HEAD`.cwd(root).text()).trim();
  const timestamp = buildTime.toISOString().slice(0, 19).replace("T", " ");
  const files: Record<string, Uint8Array> = {};
  for (const filename of staticAssets) {
    files[filename] = await Bun.file(join(source, filename)).bytes();
  }

  const entries = ["background", "popup", "config"];
  const entrypoints = entries.map((entry) => join(source, `${entry}.ts`));
  const build = await Bun.build({
    entrypoints,
    target: "browser",
    define: { BUILD_INFO: JSON.stringify(`${hash} - ${timestamp} UTC`) },
    format: "esm",
    splitting: false,
    // Remove source path comments so archives do not depend on checkout location.
    minify: { whitespace: true },
    naming: "[name].js",
  });
  if (!build.success) {
    throw new AggregateError(build.logs, "Failed to build extension modules");
  }

  const expected = new Set(entries.map((entry) => `${entry}.js`));
  for (const output of build.outputs) {
    const filename = output.path.replaceAll("\\", "/").split("/").at(-1);
    if (!filename || !expected.delete(filename)) {
      throw new Error(`Unexpected build output: ${output.path}`);
    }

    files[filename] = new Uint8Array(await output.arrayBuffer());
  }
  if (expected.size > 0) {
    throw new Error(`Missing build outputs: ${[...expected].join(", ")}`);
  }

  files["fonts/geist.woff2"] = await Bun.file(
    join(
      root,
      "node_modules/@fontsource-variable/geist/files/geist-latin-wght-normal.woff2",
    ),
  ).bytes();
  files["fonts/geist-mono.woff2"] = await Bun.file(
    join(
      root,
      "node_modules/@fontsource/geist-mono/files/geist-mono-latin-400-normal.woff2",
    ),
  ).bytes();
  for (const license of [
    "@fontsource-variable/geist/LICENSE",
    "@fontsource/geist-mono/LICENSE",
  ]) {
    files[`licenses/${license}`] = await Bun.file(
      join(root, "node_modules", license),
    ).bytes();
  }

  const sortedFiles = Object.fromEntries(
    Object.entries(files).sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0)),
  );
  // ZIP stores local time. A fixed date makes builds independent of the checkout.
  return zipSync(sortedFiles, { mtime: new Date(2000, 0, 1) });
}

if (import.meta.main) {
  const { name, version } = await Bun.file(
    join(root, "src/manifest.json"),
  ).json();
  const epoch = process.env.SOURCE_DATE_EPOCH;
  const buildTime =
    epoch === undefined ? new Date() : new Date(Number(epoch) * 1000);
  const bytes = await packageExtension(buildTime);
  const artifacts = join(root, "artifacts");
  await mkdir(artifacts, { recursive: true });
  const archive = join(artifacts, `${name}-${version}.xpi`);
  await Bun.write(archive, bytes);
  console.log(archive);
}
