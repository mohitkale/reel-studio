/** A readable file name from the video's title ("My morning coffee.mp4"), or none. */
export function downloadName(
  title: string | undefined,
  format: string,
): string | undefined {
  const base = title
    ?.normalize("NFKC")
    .replace(/[\\/:*?"<>|\u0000-\u001f]+/g, " ")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, 80)
    .replace(/[. ]+$/, "");
  return base ? `${base}.${format.toLowerCase()}` : undefined;
}
