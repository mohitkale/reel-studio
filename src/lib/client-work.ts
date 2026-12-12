import { z } from "zod";

const id = z.string().regex(/^[A-Za-z0-9_-]{1,128}$/);
const name = z.string().trim().min(1).max(100);
const campaign = z.strictObject({
  id,
  name,
  clientId: id,
  due: z.iso.date().nullable(),
  brandKitId: id.nullable(),
  assetIds: z.array(id).max(5000),
});
export const clientWorkSchema = z
  .strictObject({
    version: z.literal(1),
    revision: z.number().int().nonnegative(),
    clients: z.array(z.strictObject({ id, name })),
    campaigns: z.array(campaign),
    active: id.nullable(),
    links: z.record(
      z.string().regex(/^(video|episode):[A-Za-z0-9_-]{1,128}$/),
      id,
    ),
  })
  .refine((work) => {
    const clients = new Set(work.clients.map((c) => c.id));
    const campaigns = new Set(work.campaigns.map((c) => c.id));
    return (
      clients.size === work.clients.length &&
      campaigns.size === work.campaigns.length &&
      (!work.active || campaigns.has(work.active)) &&
      work.campaigns.every((c) => clients.has(c.clientId)) &&
      Object.values(work.links).every((c) => campaigns.has(c))
    );
  }, "Every assignment needs a known campaign and client with distinct IDs.");

export type ClientWork = z.infer<typeof clientWorkSchema>;
export type Campaign = z.infer<typeof campaign>;
export const emptyClientWork: ClientWork = {
  version: 1,
  revision: 0,
  clients: [],
  campaigns: [],
  active: null,
  links: {},
};

export function campaignFor(work: ClientWork, key?: string) {
  const id = key ? work.links[key] : work.active;
  return work.campaigns.find((c) => c.id === id);
}

export function clientLabel(work: ClientWork, clientId: string) {
  const client = work.clients.find((c) => c.id === clientId);
  if (!client) return "Solo";
  return work.clients.some((c) => c.id !== clientId && c.name === client.name)
    ? client.name + " · " + client.id.slice(-6)
    : client.name;
}

export function campaignLabel(work: ClientWork, id: string | null) {
  const campaign = work.campaigns.find((c) => c.id === id);
  if (!campaign) return "Solo · Unassigned";
  const suffix = work.campaigns.some(
    (c) =>
      c.id !== id &&
      c.clientId === campaign.clientId &&
      c.name === campaign.name,
  )
    ? " · " + campaign.id.slice(-6)
    : "";
  return clientLabel(work, campaign.clientId) + " / " + campaign.name + suffix;
}

export function inCampaign(work: ClientWork, key: string) {
  return (work.links[key] ?? null) === work.active;
}

/** Only change organization. Never rewrite a rendered file, a project or an episode. */
export function moveWork(
  work: ClientWork,
  keys: string[],
  target: string | null,
): ClientWork {
  const links = { ...work.links };
  for (const key of keys) {
    if (target) links[key] = target;
    else delete links[key];
  }
  return clientWorkSchema.parse({ ...work, links });
}
