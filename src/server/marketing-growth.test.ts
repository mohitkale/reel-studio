import { expect, it, vi } from "vitest";
import storyboard from "../../examples/series/growth/marketing.json";
import { adTranscript, highlights, marketingAction } from "./marketing-growth";

const { start, policy } = vi.hoisted(() => ({
  start: vi.fn().mockResolvedValue({state:"running"}),
  policy: vi.fn().mockReturnValue({}),
}));
vi.mock("./auth", () => ({authorize: vi.fn(), authorizeRequest: vi.fn()}));
vi.mock("./series-render-access", () => ({ seriesRenderAccess:policy }));
vi.mock("@/library/series-episodes", () => ({episodeRevision:()=> "a".repeat(64)}));
vi.mock("@/library/recording-repurpose", () => ({
  getRecording: async () => ({status:"ready",words:[{text:"Test"},{text:"recording"}]}),
  suggestRecordingClips: async () => [{title:"Try this",startWord:12,endWord:38,seconds:16}],
  getClipJob: () => undefined,
  startClips: start,
}));

it("returns only bounded ad copy from an explicitly selected ready recording", async () => {
  expect(await adTranscript(new Request("http://localhost"), "local-demo-123")).toEqual({
    text:"Test recording",truncated:false,
  });
});

it("binds recording export to a review and respects production limits", async () => {
  const request = new Request("http://localhost");
  const preview = { action:"highlights",recordingId:"local-demo-123",storyboard } as const;
  expect(marketingAction.safeParse({...preview,recordingId:"../recording"}).success).toBe(false);
  const report = await highlights(request,preview);
  expect(report).toHaveProperty("suggestions");
  expect(start).not.toHaveBeenCalled();
  const approved = {...preview,accept:"a".repeat(64)};
  await expect(highlights(request,{ ...approved,accept:"b".repeat(64) })).rejects.toThrow(/Preview/);
  policy.mockReturnValueOnce({maxSeconds:12});
  await expect(highlights(request,approved)).rejects.toThrow(/limits/);
  expect(start).not.toHaveBeenCalled();
  await highlights(request, approved);
  expect(start).toHaveBeenCalledWith(preview.recordingId, expect.objectContaining({
    reframe:"auto",format:"9:16",clips:[{title:"Try this",startWord:12,endWord:38}],
  }));
});
