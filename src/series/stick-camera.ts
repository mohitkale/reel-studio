import type { StickPlan } from "./stick-motion";
import type { ComposeSpec } from "./compose/schema";
type Skit = Extract<ComposeSpec["elements"][number], { type: "skit" }>;

// The runtime positions the world anchor *at* focus, so translate opposite
// the subject's displacement. Matching cubic easing keeps a walker centered.
export function directStickCamera(
  compose: ComposeSpec,
  skit: Skit,
  plan: StickPlan,
  actor: string,
  still: boolean,
) {
  const mode = still ? "hold" : plan.camera;
  compose.transition =
    still || !plan.cut
      ? "cut"
      : { type: plan.cut, continuous: true, dur: 0.32 };
  if (!mode) return;
  const lead = skit.cast.find((c) => c.id === actor)!;
  const partner = skit.cast.find((c) => c.id !== actor);
  const x = typeof lead.at === "number" ? lead.at : 960;
  const floor = skit.floor ?? 820;
  const y = floor - 310 * (lead.scale ?? 1) * (skit.scale ?? 1);
  const key = (cx: number, cy: number, zoom: number) => ({
    zoom,
    focus: [960 + (960 - cx) * zoom, 540 + (540 - cy) * zoom] as [
      number,
      number,
    ],
  });
  compose.steadyCamera = true;
  compose.camera = [{ zoom: 1 }];
  if (mode === "hold") return;
  skit.tags = false;
  compose.parallax = true;
  const walk = skit.tracks?.find((t) => t.actor === actor)?.walk;
  if (mode === "follow") {
    compose.camera = [key(x, floor - 210, 1.55)];
    if (walk)
      compose.camera.push({
        ...key(walk.x, floor - 210, 1.55),
        at: walk.at,
        dur: walk.duration,
      });
  } else if (mode === "shoulder") {
    const other = typeof partner?.at === "number" ? partner.at : 960;
    if (partner) partner.scale = (partner.scale ?? 1) * 1.19;
    compose.camera = [key(x * 0.55 + other * 0.45, y + 85, 1.52)];
  } else if (mode === "close") {
    compose.camera.push({ ...key(x, y, 3.1), at: 0.48, dur: 0.38 });
  } else {
    const prop = skit.props?.[0];
    const target = plan.focus ?? [prop?.x ?? 960, (prop?.y ?? floor) - 90];
    compose.camera.push({
      ...key(target[0], Math.min(target[1], floor - 176), 1.75),
      at: 0.24,
      dur: 0.48,
    });
  }
}
