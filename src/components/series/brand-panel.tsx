"use client";

import * as React from "react";
import Link from "next/link";
import { Loader2, Palette, Trash2 } from "lucide-react";
import { toast } from "sonner";

import { useBrandKits } from "@/hooks/brandkits";
import { useSeriesBrand } from "@/hooks/series-episodes";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { NativeSelect } from "@/components/ui/native-select";

interface BrandView {
  kit?: string;
  name?: string;
  colors?: Record<string, string>;
  font?: string;
  logo?: string;
  handle?: string;
  intro?: string;
  outro?: string;
}

/**
 * The brand an episode wears (M9.3): pick a brand kit and its colours, font,
 * logo, handle and stings go on the episode (saved at once, with any unsaved
 * edits); or take the brand off.
 */
export function BrandPanel({
  episodeId,
  draft,
  onApplied,
}: {
  episodeId: string;
  draft: unknown;
  onApplied: (json: unknown) => void;
}) {
  const kits = useBrandKits();
  const apply = useSeriesBrand(episodeId);
  const brand = ((draft as { brand?: BrandView })?.brand ??
    null) as BrandView | null;
  const [kitId, setKitId] = React.useState("");
  const chosen =
    kitId || brand?.kit || kits.data?.find((k) => k.isDefault)?.id || "";
  const run = (id: string | null) =>
    apply.mutate(
      { kitId: id, episode: draft },
      {
        onSuccess: (detail) => {
          onApplied(detail.json);
          toast.success(
            id ? "Brand applied and saved" : "Brand removed and saved",
          );
        },
        onError: (err) =>
          toast.error("Could not apply the brand", {
            description: (err as Error).message,
          }),
      },
    );
  const swatches = Object.values(brand?.colors ?? {});
  return (
    <div className="grid gap-2">
      <Label htmlFor="ep-brand">Brand kit (optional)</Label>
      <div className="flex flex-wrap items-center gap-2">
        <NativeSelect
          id="ep-brand"
          className="w-56"
          value={chosen}
          onChange={(e) => setKitId(e.target.value)}
          disabled={!kits.data?.length}
        >
          {(kits.data ?? []).map((k) => (
            <option key={k.id} value={k.id}>
              {k.name}
              {k.isDefault ? " (default)" : ""}
            </option>
          ))}
        </NativeSelect>
        <Button
          size="sm"
          variant="outline"
          disabled={!chosen || apply.isPending}
          onClick={() => run(chosen)}
        >
          {apply.isPending ? (
            <Loader2 className="size-3.5 animate-spin" />
          ) : (
            <Palette className="size-3.5" />
          )}
          {brand ? "Apply again" : "Apply brand"}
        </Button>
        {brand && (
          <Button
            size="sm"
            variant="ghost"
            disabled={apply.isPending}
            onClick={() => run(null)}
          >
            <Trash2 className="size-3.5" />
            Remove brand
          </Button>
        )}
        <Link
          href="/brand-kits"
          className="text-muted-foreground text-xs underline"
        >
          Edit brand kits
        </Link>
      </div>
      {brand ? (
        <p
          className="text-muted-foreground flex flex-wrap items-center gap-2 text-xs"
          aria-label="Brand summary"
        >
          <span>Wearing {brand.name ?? "a brand"}:</span>
          {swatches.map((c) => (
            <span
              key={c}
              title={c}
              className="inline-block size-3.5 rounded-sm border"
              style={{ background: c }}
            />
          ))}
          {brand.font && <span>font {brand.font}</span>}
          {brand.logo && <span>· logo in the mark</span>}
          {brand.handle && <span>· end card by {brand.handle}</span>}
          {brand.intro && <span>· intro sting</span>}
          {brand.outro && <span>· outro sting</span>}
        </p>
      ) : (
        <p className="text-muted-foreground text-xs">
          A kit&apos;s colours, font, logo, handle and stings go on the episode;
          without one it keeps the series look.
        </p>
      )}
    </div>
  );
}
