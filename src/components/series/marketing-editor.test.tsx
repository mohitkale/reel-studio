// @vitest-environment jsdom
import { act, useState } from "react";
import { createRoot } from "react-dom/client";
import { expect, it, vi } from "vitest";
import starter from "../../../examples/series/growth/marketing.json";
import { marketingPlan } from "@/series/marketing";
import { marketingSchema } from "@/storyboard/marketing";
import { MarketingEditor } from "./marketing-editor";
import { apiPost } from "@/lib/api-client";

vi.mock("@/lib/api-client", () => ({apiGet: vi.fn(),apiPost: vi.fn()}));

it("applies the edited brief, opens a derived cut, and restores the private master", async ({onTestFinished})=>{
  vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT",true);
  const host = document.createElement("div");
  document.body.append(host);
  const root = createRoot(host);
  onTestFinished(()=>{
    act(()=>root.unmount());
    host.remove();
    vi.unstubAllGlobals();
  });
  vi.mocked(apiPost).mockImplementation(async (_url, body) => {
    const request = body as { growth: { storyboard:unknown; day:number } };
    return {...marketingPlan(request.growth.storyboard,request.growth.day),warnings:[]};
  });
  function Harness() {
    const [value,edit] = useState(JSON.stringify(starter));
    return <><MarketingEditor input={value} onEdit={edit} saved={false} busy={false}/>
      <output>{value}</output></>;
  }
  act(()=>root.render(<Harness/>));
  const board = () => JSON.parse(host.querySelector("output")!.textContent!);
  const button = (text:string) => [...host.querySelectorAll("button")].find(b=>b.textContent?.includes(text))!;
  host.querySelector<HTMLInputElement>("[name=product]")!.value = "Test tray";
  host.querySelector<HTMLTextAreaElement>("[name=reference0]")!.value = "Sample ad transcript";
  await act(async()=>button("Apply to JSON").click());
  expect(board().title).toBe("Test tray");
  expect(marketingSchema.parse(board().pack.marketing).references?.[0]?.text).toBe("Sample ad transcript");
  act(()=>button("Open day 1").click());
  expect(board().pack.marketing).toBeUndefined();
  expect(board().publish.title).toContain("Test tray");
  act(()=>button("Return to campaign master").click());
  expect(board().pack.marketing.references).toHaveLength(1);
});
