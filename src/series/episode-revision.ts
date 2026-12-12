/** Hash exactly the saved version the creator opened, even when the query cache refreshes. */
export function canonicalEpisode(input: unknown) {
  return JSON.stringify(input, (_key, value: unknown) =>
    value && typeof value === "object" && !Array.isArray(value)
      ? Object.fromEntries(
          Object.entries(value).sort(([a], [b]) =>
            a < b ? -1 : a > b ? 1 : 0,
          ),
        )
      : value,
  );
}

export async function editorRevision(saved: string) {
  const bytes = new TextEncoder().encode(canonicalEpisode(JSON.parse(saved)));
  const hash = await crypto.subtle.digest("SHA-256", bytes);
  return Array.from(new Uint8Array(hash), (v) =>
    v.toString(16).padStart(2, "0"),
  ).join("");
}
