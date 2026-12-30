"use client";

import type { DirectorRow } from "@/video/visual-director";

export function DirectorList({ rows, onSelect }: { rows: DirectorRow[]; onSelect?: (id: string) => void }) {
  const repeats = rows.filter(r => r.shot?.repeated).length;
  const active = rows.filter(r => r.shot && !r.shot.keep).length;
  return (
    <details className="w-full min-w-0 rounded-lg border p-3 text-sm">
      <summary className="cursor-pointer font-medium">
        Auto director · {active} of {rows.length} shots
        {repeats > 0 && <span className="text-muted-foreground"> · {repeats} repeated visuals</span>}
      </summary>
      <p className="text-muted-foreground my-2 text-xs">
        {onSelect && "Select a shot to inspect it. "}Sound accents are planned relative to the cut.
        The mix respects existing cues and mute settings.
        {rows.some(row => row.shot?.musicBed) && " The director plans quiet backing music for eligible shots."}
      </p>
      <ol className="max-h-72 divide-y overflow-y-auto">
        {rows.map(({ id, label, shot, framing }, index) => {
          const title = (index + 1) + ". " + label;
          return (
            <li key={id} className="grid min-w-0 gap-1 py-2">
              {onSelect ? (
                <button type="button" className="truncate text-left font-medium hover:underline" onClick={() => onSelect(id)}>
                  {title}
                </button>
              ) : <strong className="truncate font-medium">{title}</strong>}
              {shot && !shot.keep ? (
                <>
                  <div className="flex flex-wrap items-center gap-x-2 text-xs">
                    <span className="bg-muted rounded px-1.5 py-0.5 font-medium capitalize">{shot.beat}</span>
                    {shot.illustration && <span>{shot.illustration.replaceAll("-", " ")}</span>}
                    <span>{framing ?? shot.camera}</span>
                    <span>{framing ? shot.flow : shot.cut}</span>
                    {shot.sound && <span>{shot.sound} +{shot.land.toFixed(2)}s</span>}
                  </div>
                  <span className="text-muted-foreground text-xs">{shot.reason}</span>
                </>
              ) : <span className="text-muted-foreground text-xs">Existing direction preserved</span>}
            </li>
          );
        })}
      </ol>
    </details>
  );
}
