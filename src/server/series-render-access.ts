import { hasMcpScope } from "@/production/mcp-access";
import { authorizeRequest } from "./auth";
export function seriesRenderAccess(req: Request) {
  const auth = authorizeRequest(req, "production:submit");
  if (auth.origin === "web" || auth.token.kind === "local") return {};
  if (auth.token.kind === "legacy") return { approval: true };
  return {
    approval: !hasMcpScope(auth.token.record, "production:automatic"),
    maxSeconds: auth.token.record.maxDurationSeconds,
    maxRows: auth.token.record.maxBatchSize,
  };
}
