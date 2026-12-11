for (const section of document.querySelectorAll("section")) {
  const name = section.querySelector("code").textContent;
  section.querySelector("button").addEventListener("click", async () => {
    const feedback = document.querySelector("#feedback");
    try {
      await navigator.clipboard.writeText(name);
      feedback.textContent = `Copied ${name}`;
    } catch {
      feedback.textContent = "Select the preference name and copy it manually.";
    }
  });
}
