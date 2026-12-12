"use client";

import { useState } from "react";
import { useSeriesCast } from "@/hooks/series-episodes";
import {
  libraryPair,
  pairRefs,
  starterPairs,
  type PairRef,
  type SkitPair,
} from "@/series/skit-pairs";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { NativeSelect } from "@/components/ui/native-select";

const storageKey = "reel-studio.skit-pairs.v1";
function readPairs(): PairRef[] {
  try {
    return pairRefs.parse(JSON.parse(localStorage.getItem(storageKey) ?? "[]"));
  } catch {
    return [];
  }
}

export function SkitPairPicker({
  pair,
  onPick,
}: {
  pair?: SkitPair;
  onPick: (pair?: SkitPair) => void;
}) {
  const { data: library = [], isLoading, isError } = useSeriesCast();
  const [saved, setSaved] = useState(readPairs);
  const [creating, setCreating] = useState(false);
  const [left, setLeft] = useState("");
  const [right, setRight] = useState("");
  const [name, setName] = useState("");
  const [error, setError] = useState("");
  const choices = [...starterPairs, ...saved];
  function choose(value: string) {
    setError("");
    setCreating(false);
    const item = choices.find((c) => c.name === value);
    try {
      onPick(item && ("cast" in item ? item : libraryPair(item, library)));
    } catch (e) {
      setError((e as Error).message);
    }
  }
  function save() {
    try {
      const ref = { name: name.trim(), left, right };
      if (!ref.name || /[/\\]/.test(ref.name))
        throw Error("Name the pair without slashes.");
      if (choices.some((c) => c.name.toLowerCase() === ref.name.toLowerCase()))
        throw Error("Choose a different pair name.");
      const next = libraryPair(ref, library);
      const refs = [...saved, ref];
      try {
        localStorage.setItem(storageKey, JSON.stringify(refs));
        setError("");
      } catch {
        setError(
          "Browser storage is unavailable. This pair will last until you close the dialog.",
        );
      }
      setSaved(refs);
      setCreating(false);
      setName("");
      onPick(next);
    } catch (e) {
      setError((e as Error).message);
    }
  }
  return (
    <div className="grid min-w-0 gap-2">
      <label>
        Character pair
        <NativeSelect
          value={pair?.name ?? ""}
          onChange={(e) => choose(e.target.value)}
        >
          <option value="">Custom speakers</option>
          {choices.map((p) => (
            <option
              key={p.name}
              value={p.name}
              disabled={!("cast" in p) && isLoading}
            >
              {p.name}
              {"cast" in p
                ? " · " + p.cast.map((c) => c.name).join(" & ")
                : " · saved"}
            </option>
          ))}
        </NativeSelect>
      </label>
      <button
        type="button"
        className="text-primary justify-self-start text-xs underline-offset-2 hover:underline"
        aria-expanded={creating}
        onClick={() => {
          setCreating(!creating);
          setError("");
        }}
      >
        {creating
          ? "Close pair editor"
          : "Pair characters from the cast library"}
      </button>
      {creating &&
        (isError ? (
          <p role="alert">Could not load your cast library.</p>
        ) : isLoading ? (
          <p>Loading characters…</p>
        ) : library.length < 2 ? (
          <p className="text-muted-foreground text-xs">
            Save two characters to the cast library from an episode’s Cast tab
            to make your own pair.
          </p>
        ) : (
          <div className="grid gap-2 rounded-md border p-3">
            <div className="grid grid-cols-2 gap-2">
              {(["Left", "Right"] as const).map((side) => (
                <label key={side} className="min-w-0">
                  {side} character
                  <NativeSelect
                    value={side === "Left" ? left : right}
                    onChange={(e) =>
                      (side === "Left" ? setLeft : setRight)(e.target.value)
                    }
                  >
                    <option value="">Choose…</option>
                    {library.map((c) => (
                      <option
                        key={c.id}
                        value={c.id}
                        disabled={c.id === (side === "Left" ? right : left)}
                      >
                        {c.name} · {c.style}
                      </option>
                    ))}
                  </NativeSelect>
                </label>
              ))}
            </div>
            <label>
              Pair name
              <Input
                value={name}
                maxLength={48}
                placeholder="Café regulars"
                onChange={(e) => setName(e.target.value)}
              />
            </label>
            <p className="text-muted-foreground text-xs">
              Save this pairing in this browser. New skits use the latest looks
              and local voices from the library.
            </p>
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={save}
              disabled={!left || !right || !name.trim()}
            >
              Save and use pair
            </Button>
          </div>
        ))}
      {!creating && pair && (
        <p className="text-muted-foreground text-xs">
          {pair.cast.map((c) => c.name + " · " + c.style).join(" / ")}. Switch
          to Custom speakers to rename them.
          {!!pair.replacedCloudVoices?.length &&
            " Local voices replace cloud voices for " +
              pair.replacedCloudVoices.join(" and ") +
              "."}
        </p>
      )}
      {error && (
        <p role="alert" className="text-destructive text-sm">
          {error}
        </p>
      )}
    </div>
  );
}
