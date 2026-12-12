"use client";
import { useState } from "react";
import {
  assistantSetup,
  clients,
  creatorPrompt,
  testPrompt,
} from "@/lib/assistant-setup";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { NativeSelect } from "@/components/ui/native-select";
import { toast } from "sonner";
function CopyText({ label, text }: { label: string; text: string }) {
  return (
    <div className="grid gap-2">
      <pre className="bg-muted rounded-lg p-3 text-xs break-all whitespace-pre-wrap">
        {text}
      </pre>
      <Button
        variant="outline"
        className="justify-self-start"
        onClick={async () => {
          try {
            await navigator.clipboard.writeText(text);
            toast.success("Copied");
          } catch {
            toast.error("Select the text and copy it manually.");
          }
        }}
      >
        {label}
      </Button>
    </div>
  );
}
export function AssistantSetup() {
  const [client, setClient] = useState<(typeof clients)[number]>(clients[0]),
    [folder, setFolder] = useState(""),
    [node, setNode] = useState("");
  const setup = assistantSetup(client, folder, node);
  return (
    <section id="connect-assistant" className="mb-6 grid min-w-0 gap-3 text-sm">
      <h3 className="font-semibold">Connect a local assistant</h3>
      <p>
        Use a trusted client on this computer. It can read and change projects
        and request local renders. Your assistant provider may receive text,
        previews and audio. Use scoped access below for shared studios.
      </p>
      <label>
        Client
        <NativeSelect
          value={client}
          onChange={(e) => setClient(e.target.value as typeof client)}
        >
          {clients.map((c) => (
            <option key={c}>{c}</option>
          ))}
        </NativeSelect>
      </label>
      <p>
        From the Reel Studio folder, run{" "}
        <code>node -p &quot;process.cwd()&quot;</code> and{" "}
        <code>node -p &quot;process.execPath&quot;</code> to find these two
        paths.
      </p>
      <label>
        Reel Studio folder
        <Input value={folder} onChange={(e) => setFolder(e.target.value)} />
      </label>
      <label>
        Node executable
        <Input value={node} onChange={(e) => setNode(e.target.value)} />
      </label>
      {setup ? (
        <>
          <p>
            Merge the Reel Studio entry into <code>{setup.file}</code>,
            preserving other servers. Restart {client}.
          </p>
          <CopyText label="Copy configuration" text={setup.config} />
        </>
      ) : (
        <p>Enter both absolute paths to generate the configuration.</p>
      )}
      <details>
        <summary>Test the connection in your assistant</summary>
        <div className="grid gap-3 py-3">
          <CopyText label="Copy read-only test" text={testPrompt} />
          <p>When the sample title appears, try a draft.</p>
          <CopyText label="Copy first draft prompt" text={creatorPrompt} />
        </div>
      </details>
    </section>
  );
}
