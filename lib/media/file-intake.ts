export function hasFileDrag(types: readonly string[] | DOMStringList): boolean {
  return Array.from(types).includes("Files");
}

export function filesFromClipboard(data: Pick<DataTransfer, "files" | "items">): File[] {
  const files = Array.from(data.files ?? []);
  if (files.length) return files;
  return Array.from(data.items ?? [])
    .filter((item) => item.kind === "file")
    .map((item) => item.getAsFile())
    .filter((file): file is File => file !== null);
}
