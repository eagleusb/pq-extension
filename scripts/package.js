import { mkdir, readdir } from "node:fs/promises";
import { join } from "node:path";
import { zipSync } from "fflate";

const root = join(import.meta.dir, "..");
const source = join(root, "src");
const { name, version } = await Bun.file(join(source, "manifest.json")).json();
const files = {};

for (const filename of (await readdir(source, { recursive: true })).sort()) {
  const file = Bun.file(join(source, filename));
  if ((await file.stat()).isFile()) {
    files[filename.replaceAll("\\", "/")] = await file.bytes();
  }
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

const artifacts = join(root, "artifacts");
await mkdir(artifacts, { recursive: true });
const archive = join(artifacts, `${name}-${version}.xpi`);
// ZIP stores local time. A fixed date makes builds independent of the checkout.
const bytes = zipSync(files, { mtime: new Date(2000, 0, 1) });
await Bun.write(archive, bytes);
console.log(archive);
