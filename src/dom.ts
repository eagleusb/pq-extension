export function element<T extends HTMLElement = HTMLElement>(
  selector: string,
): T {
  const node = document.querySelector<T>(selector);
  if (!node) {
    throw new Error(`Missing element: ${selector}`);
  }
  return node;
}
