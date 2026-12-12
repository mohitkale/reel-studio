// @vitest-environment jsdom
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { buildFromForm, SERIES_FORMS } from "@/series/forms";
import { QuickForms, StartBox } from "./start-box";

const { mutate, push } = vi.hoisted(() => ({ mutate: vi.fn(), push: vi.fn() }));
vi.mock("next/navigation", () => ({ useRouter: () => ({ push }) }));
vi.mock("@/hooks/series-episodes", () => ({
  useStartSeriesEpisode: () => ({ mutate, isPending: false }),
}));

let root: Root;
let host: HTMLDivElement;
beforeEach(() => {
  vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
  host = document.createElement("div");
  document.body.append(host);
  root = createRoot(host);
});
afterEach(() => {
  act(() => root.unmount());
  host.remove();
  vi.unstubAllGlobals();
  vi.clearAllMocks();
});

function click(text: string) {
  const button = [...document.querySelectorAll("button")].find(
    (b) => b.textContent === text,
  );
  expect(button, text).toBeDefined();
  act(() => button!.click());
}

const field = (selector: string) =>
  document.querySelector<
    HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement
  >(selector)!;
function fill(selector: string, value: string) {
  const el = field(selector);
  act(() => {
    Object.getOwnPropertyDescriptor(
      Object.getPrototypeOf(el),
      "value",
    )!.set!.call(el, value);
    el.dispatchEvent(
      new Event(el instanceof HTMLSelectElement ? "change" : "input", {
        bubbles: true,
      }),
    );
  });
}

it.each(SERIES_FORMS)(
  "builds and opens the editable $id sample in local preview",
  (form) => {
    act(() => root.render(<QuickForms />));
    click("Quiz, countdown, fact or chat");
    fill("label:first-child select", form.id);
    fill("label:nth-child(2) select", "1:1");
    click("Use sample");
    expect(document.querySelectorAll('[id$="-title"]')).toHaveLength(1);
    click("Save and preview");
    expect(mutate).toHaveBeenCalledOnce();
    const [request, callbacks] = mutate.mock.calls[0];
    expect(request).toMatchObject({
      format: form.format,
      form: form.id,
      aspect: "1:1",
    });
    expect(request.render).toBeUndefined();
    expect(buildFromForm(form, request.fields, {}).issues).toEqual([]);
    callbacks.onSuccess({ episode: { id: "ep_0123456789" } });
    expect(push).toHaveBeenCalledWith("/series/ep_0123456789?preview=1");
  },
);

it("keeps expanded fields and titles separate from the other form and planner", () => {
  act(() =>
    root.render(
      <StartBox
        suggestion={(format, topic) => (
          <output>
            {format} {topic}
          </output>
        )}
      />,
    ),
  );
  fill("#start-topic", "Top 5 animals");
  expect(document.querySelector("output")?.textContent).toBe(
    "top-n Top 5 animals",
  );
  fill("#start-title", "My plan");
  fill("#start-render", "check");
  click("fill in the top-n countdown form");
  expect(field("#start-title")).toBeNull();
  click("Use sample");
  click("Another place");
  fill('[id$="-item4"]', "Springbok");
  click("fill in the did you know form");
  expect(field('[id$="-title"]').value).toBe("");
  click("Use sample");
  click("Build it");
  const fact = mutate.mock.calls[0][0];
  expect(fact.form).toBe("fact");
  expect(fact.title).toBeUndefined();
  expect(fact.fields.title).toBeUndefined();
  expect(fact.fields.item4).toBeUndefined();
  click("fill in the top-n countdown form");
  expect(field('[id$="-item4"]').value).toBe("Springbok");
  expect(field('[id$="-title"]').value).toBe("Fastest animals");
  click("Build it");
  const countdown = mutate.mock.calls[1][0];
  expect(countdown).toMatchObject({
    form: "countdown",
    render: "check",
    title: "Fastest animals",
  });
  expect(countdown.fields.fact).toBeUndefined();
  click("with a chat assistant");
  expect(field("#start-title").value).toBe("My plan");
  click("Plan it");
  expect(mutate.mock.calls[2][0]).toEqual({
    format: "top-n",
    topic: "Top 5 animals",
    title: "My plan",
    render: "check",
  });
});

it("offers only valid quiz answers and keeps expanded questions across formats", () => {
  act(() => root.render(<QuickForms />));
  click("Quiz, countdown, fact or chat");
  click("Use sample");
  click("Another question");
  fill('[id$="-q2"]', "How many moons does Earth have?");
  fill('[id$="-q2_options"]', "3 | 2 | 1");
  const answers = () =>
    [...document.querySelectorAll('[id$="-q2_answer"] option')].map(
      (o) => o.textContent,
    );
  expect(answers()).toEqual(["Choose an answer", "3", "2", "1"]);
  fill('[id$="-q2_answer"]', "1");
  fill("label:first-child select", "chat");
  expect(field('[id$="-title"]').value).toBe("");
  fill("label:first-child select", "quiz");
  expect(field('[id$="-q2_answer"]').value).toBe("1");
  fill('[id$="-q2_type"]', "tf");
  expect(answers()).toEqual(["Choose an answer", "True", "False"]);
  expect(field('[id$="-q2_options"]')).toBeNull();
  click("Save and preview");
  expect(mutate).not.toHaveBeenCalled();
});
