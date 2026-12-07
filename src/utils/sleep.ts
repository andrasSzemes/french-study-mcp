// Use the global timer so this utility works in browsers, Node.js, and tests without depending on window.
export function sleep(milliseconds: number): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, milliseconds);
  });
}
