import { element } from "./dom.ts";

declare const BUILD_INFO: string;

const feedback = element("#feedback");
const { version } = browser.runtime.getManifest();
element("#version").textContent = `v${version} - ${BUILD_INFO}`;

async function copyNames(text: string, message: string) {
  try {
    await navigator.clipboard.writeText(text);
    feedback.textContent = message;
  } catch {
    feedback.textContent =
      "Select the preference names and copy them manually.";
  }
}

const names: string[] = [];
for (const row of document.querySelectorAll(".settings li")) {
  const name = row.querySelector("code")?.textContent ?? "";
  names.push(name);
  const copy =
    element<HTMLTemplateElement>(
      "#copy-button",
    ).content.firstElementChild?.cloneNode(true);
  if (!(copy instanceof HTMLButtonElement)) {
    throw new Error("Missing copy button");
  }
  copy.title = `Copy ${name}`;
  copy.setAttribute("aria-label", copy.title);
  copy.addEventListener("click", () => copyNames(name, `Copied ${name}`));
  row.append(copy);
}

element("#copy-all").addEventListener("click", () =>
  copyNames(names.join("\n"), "Copied all preference names"),
);

// Firefox normally rejects privileged URLs. Keep the clipboard intact until
// the user explicitly chooses to replace it with the address.
element("#open").addEventListener("click", async (event) => {
  event.preventDefault();
  try {
    await browser.tabs.create({ url: "about:config" });
  } catch {
    element("#fallback").hidden = false;
    element("#new-tab").focus();
  }
});

element("#new-tab").addEventListener("click", async () => {
  try {
    await navigator.clipboard.writeText("about:config");
    await browser.tabs.create({});
  } catch {
    feedback.textContent = "Type about:config in the Firefox address bar.";
  }
});
