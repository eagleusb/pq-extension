const feedback = document.querySelector("#feedback");

async function copyNames(text, message) {
  try {
    await navigator.clipboard.writeText(text);
    feedback.textContent = message;
  } catch {
    feedback.textContent =
      "Select the preference names and copy them manually.";
  }
}

const names = [];
for (const row of document.querySelectorAll(".settings li")) {
  const name = row.querySelector("code").textContent;
  names.push(name);
  const copy = document
    .querySelector("#copy-button")
    .content.firstElementChild.cloneNode(true);
  copy.title = `Copy ${name}`;
  copy.setAttribute("aria-label", copy.title);
  copy.addEventListener("click", () => copyNames(name, `Copied ${name}`));
  row.append(copy);
}

document
  .querySelector("#copy-all")
  .addEventListener("click", () =>
    copyNames(names.join("\n"), "Copied all preference names"),
  );

// Firefox normally rejects privileged URLs. Keep the clipboard intact until
// the user explicitly chooses to replace it with the address.
document.querySelector("#open").addEventListener("click", async (event) => {
  event.preventDefault();
  try {
    await browser.tabs.create({ url: "about:config" });
  } catch {
    document.querySelector("#fallback").hidden = false;
    document.querySelector("#new-tab").focus();
  }
});

document.querySelector("#new-tab").addEventListener("click", async () => {
  try {
    await navigator.clipboard.writeText("about:config");
    await browser.tabs.create({});
  } catch {
    feedback.textContent = "Type about:config in the Firefox address bar.";
  }
});
