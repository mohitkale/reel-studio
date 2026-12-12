"use client";

import { useState } from "react";
import Link from "next/link";
import { toast } from "sonner";
import { useClientWork, useSaveClientWork } from "@/hooks/client-work";
import { useProjects } from "@/hooks/script";
import { useSeriesEpisodes } from "@/hooks/series-episodes";
import { useAssets } from "@/hooks/assets";
import { useBrandKits } from "@/hooks/brandkits";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { NativeSelect } from "@/components/ui/native-select";
import {
  campaignLabel,
  clientLabel,
  campaignFor,
  clientWorkSchema,
  moveWork,
  type ClientWork,
  type Campaign,
} from "@/lib/client-work";
import { libraryItems } from "./library-items";

function Options({ solo = "Solo · Unassigned" }: { solo?: string }) {
  const work = useClientWork();
  return (
    <>
      <option value="">{solo}</option>
      {work.campaigns.map((c) => (
        <option key={c.id} value={c.id}>
          {campaignLabel(work, c.id)}
        </option>
      ))}
    </>
  );
}

export function ClientSwitcher() {
  const work = useClientWork();
  const save = useSaveClientWork();
  if (!work.campaigns.length) return null;
  return (
    <div className="bg-muted/60 flex min-w-0 items-center gap-2 border-b px-4 py-1 text-sm">
      <label className="flex min-w-0 items-center gap-2">
        <span className="hidden sm:inline">Active campaign</span>
        <NativeSelect
          aria-label="Active campaign"
          className="max-w-sm min-w-0"
          disabled={save.isPending}
          value={work.active ?? ""}
          onChange={(e) =>
            save.mutate({ ...work, active: e.target.value || null })
          }
        >
          <Options />
        </NativeSelect>
      </label>
      <Link href="/library#clients" className="shrink-0 underline">
        Manage clients
      </Link>
    </div>
  );
}

function CampaignForm({
  current,
  onSaved,
}: {
  current?: Campaign;
  onSaved: () => void;
}) {
  const work = useClientWork();
  const save = useSaveClientWork();
  const { data: kits = [] } = useBrandKits(false);
  const { data: assets = [] } = useAssets(undefined, false);
  const [client, setClient] = useState(current?.clientId ?? "");
  const [newClient, setNewClient] = useState("");
  const [name, setName] = useState(current?.name ?? "");
  const [due, setDue] = useState(current?.due ?? "");
  const [brand, setBrand] = useState(current?.brandKitId ?? "");
  const [selected, setSelected] = useState(current?.assetIds ?? []);
  function submit() {
    const id = current?.id ?? crypto.randomUUID();
    const clientId = client || crypto.randomUUID();
    const campaign = {
      id,
      clientId,
      name: name.trim(),
      due: due || null,
      brandKitId: brand || null,
      assetIds: selected,
    };
    save.mutate(
      {
        ...work,
        active: id,
        clients: client
          ? work.clients
          : [...work.clients, { id: clientId, name: newClient.trim() }],
        campaigns: current
          ? work.campaigns.map((c) => (c.id === id ? campaign : c))
          : [...work.campaigns, campaign],
      },
      {
        onSuccess: () => {
          onSaved();
          toast.success("Campaign saved and selected");
        },
      },
    );
  }
  return (
    <fieldset
      disabled={save.isPending}
      className="grid min-w-0 gap-3 sm:grid-cols-2"
    >
      {!current && (
        <label>
          Client
          <NativeSelect
            value={client}
            onChange={(e) => setClient(e.target.value)}
          >
            <option value="">New client</option>
            {work.clients.map((c) => (
              <option key={c.id} value={c.id}>
                {clientLabel(work, c.id)}
              </option>
            ))}
          </NativeSelect>
        </label>
      )}
      {!client && (
        <label>
          Client name
          <Input
            maxLength={100}
            value={newClient}
            onChange={(e) => setNewClient(e.target.value)}
          />
        </label>
      )}
      <label>
        Campaign name
        <Input
          maxLength={100}
          value={name}
          onChange={(e) => setName(e.target.value)}
        />
      </label>
      <label>
        Deadline (optional)
        <Input
          type="date"
          value={due}
          onChange={(e) => setDue(e.target.value)}
        />
      </label>
      <label>
        Default brand kit
        <NativeSelect value={brand} onChange={(e) => setBrand(e.target.value)}>
          <option value="">No kit</option>
          {kits.map((k) => (
            <option key={k.id} value={k.id}>
              {k.name} {k.handle}
            </option>
          ))}
        </NativeSelect>
        <Link href="/brand-kits" className="underline">
          Manage brand kits
        </Link>
      </label>
      <div>
        <p>Suggested assets · {selected.length} selected</p>
        <div className="max-h-32 overflow-auto rounded border p-2">
          {!assets.length && (
            <Link href="/assets" className="underline">
              Upload media
            </Link>
          )}
          {assets.map((a) => (
            <label key={a.id} className="block break-all">
              <input
                type="checkbox"
                checked={selected.includes(a.id)}
                onChange={(e) =>
                  setSelected(
                    e.target.checked
                      ? [...selected, a.id]
                      : selected.filter((id) => id !== a.id),
                  )
                }
              />{" "}
              {a.name ?? a.id} · {a.type}
            </label>
          ))}
        </div>
        <p className="text-muted-foreground text-xs">
          You can reuse an asset in several campaigns.
        </p>
      </div>
      <Button
        className="justify-self-start"
        disabled={!name.trim() || (!client && !newClient.trim())}
        onClick={submit}
      >
        {current ? "Save campaign settings" : "Create and select campaign"}
      </Button>
    </fieldset>
  );
}

function MoveWork() {
  const work = useClientWork();
  const save = useSaveClientWork();
  const videos = useProjects(false);
  const episodes = useSeriesEpisodes(false);
  const items = libraryItems(videos.data, episodes.data?.episodes);
  const [key, setKey] = useState("");
  const [target, setTarget] = useState(work.active ?? "");
  const [group, setGroup] = useState(false);
  const item = items.find((i) => i.key === key);
  const from = work.links[key] ?? null;
  const affected =
    item && group && item.group
      ? items.filter(
          (i) =>
            i.group?.value === item.group?.value &&
            (work.links[i.key] ?? null) === from,
        )
      : item
        ? [item]
        : [];
  return (
    <div className="grid gap-2">
      <label>
        Saved work
        <NativeSelect
          value={key}
          onChange={(e) => {
            setKey(e.target.value);
            setGroup(false);
          }}
        >
          <option value="">Choose a project or episode</option>
          {items.map((i) => (
            <option key={i.key} value={i.key}>
              {i.name} · {campaignLabel(work, work.links[i.key])} ·{" "}
              {i.key.slice(-6)}
            </option>
          ))}
        </NativeSelect>
      </label>
      {item?.group && (
        <label>
          <input
            type="checkbox"
            checked={group}
            onChange={(e) => setGroup(e.target.checked)}
          />{" "}
          Include all of {item.group.label} in the same campaign
        </label>
      )}
      <label>
        Move to
        <NativeSelect
          value={target}
          onChange={(e) => setTarget(e.target.value)}
        >
          <Options />
        </NativeSelect>
      </label>
      {item && (
        <div className="space-y-2 rounded border p-3">
          <p>
            {campaignLabel(work, from)} → {campaignLabel(work, target || null)}
          </p>
          <ul className="max-h-32 overflow-auto">
            {affected.map((i) => (
              <li key={i.key}>
                {i.name} · {i.type} · {i.key.slice(-6)}
              </li>
            ))}
          </ul>
          <p>
            Only these library and queue links will move. Media, saved branding
            and exports stay unchanged. Check the destination brand before
            delivery.
          </p>
          <Button
            disabled={from === (target || null) || save.isPending}
            onClick={() =>
              save.mutate(
                moveWork(
                  work,
                  affected.map((i) => i.key),
                  target || null,
                ),
                {
                  onSuccess: () => {
                    setKey("");
                    setGroup(false);
                    toast.success("Assignments updated");
                  },
                },
              )
            }
          >
            Confirm move of {affected.length}
          </Button>
        </div>
      )}
    </div>
  );
}

function Backups() {
  const work = useClientWork();
  const save = useSaveClientWork();
  const [restore, setRestore] = useState<ClientWork>();
  const [error, setError] = useState("");
  async function inspect(file?: File) {
    setRestore(undefined);
    setError("");
    if (!file) return;
    try {
      if (file.size > 1024 * 1024) throw Error();
      setRestore(clientWorkSchema.parse(JSON.parse(await file.text())));
    } catch {
      setError("Choose a valid client backup under 1 MB.");
    }
  }
  return (
    <div className="grid gap-2">
      <a
        className="underline"
        download="reel-client-assignments.json"
        href={
          "data:application/json;charset=utf-8," +
          encodeURIComponent(JSON.stringify(work, null, 2))
        }
      >
        Download assignment backup
      </a>
      <label>
        Restore assignments from a backup
        <Input
          type="file"
          accept=".json"
          onChange={(e) => void inspect(e.target.files?.[0])}
        />
      </label>
      {error && <p role="alert">{error}</p>}
      {restore && (
        <>
          <p>
            Replace current assignments with {restore.clients.length} clients,{" "}
            {restore.campaigns.length} campaigns and{" "}
            {Object.keys(restore.links).length} links. This leaves videos,
            assets and review records unchanged. Back up the current assignments
            first.
          </p>
          <Button
            disabled={save.isPending}
            onClick={() =>
              save.mutate(
                { ...restore, revision: work.revision },
                { onSuccess: () => setRestore(undefined) },
              )
            }
          >
            Confirm restore
          </Button>
        </>
      )}
    </div>
  );
}

export function ClientManager() {
  const work = useClientWork();
  const [open, setOpen] = useState(false);
  const [adding, setAdding] = useState(false);
  const current = campaignFor(work);
  return (
    <details
      id="clients"
      className="mb-4 space-y-3 rounded-xl border p-3 text-sm"
      onToggle={(event) => setOpen(event.currentTarget.open)}
    >
      <summary className="cursor-pointer font-semibold">
        Clients and campaigns
      </summary>
      {open && (
        <>
          <p>
            Optional local organization for one operator. Anyone using this
            Studio can switch clients. Campaigns do not restrict access.
          </p>
          {current && (
            <div className="flex flex-wrap items-center gap-3">
              <strong>{campaignLabel(work, current.id)}</strong>
              <Button
                size="sm"
                variant="outline"
                onClick={() => setAdding(!adding)}
              >
                {adding ? "Edit selected campaign" : "New campaign"}
              </Button>
            </div>
          )}
          <CampaignForm
            key={
              (adding ? "new" : "edit") + work.active + JSON.stringify(current)
            }
            current={adding ? undefined : current}
            onSaved={() => setAdding(false)}
          />
          {work.campaigns.length > 0 && (
            <details className="space-y-2">
              <summary className="cursor-pointer">Move saved work</summary>
              <MoveWork key={work.active} />
            </details>
          )}
          <details className="space-y-2">
            <summary className="cursor-pointer">
              Back up or restore assignments
            </summary>
            <Backups />
          </details>
        </>
      )}
    </details>
  );
}
