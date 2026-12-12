"use client";

import { createContext, useContext, useEffect, type ReactNode } from "react";
import { usePathname } from "next/navigation";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { apiGet, apiPost } from "@/lib/api-client";
import {
  campaignLabel,
  emptyClientWork,
  type ClientWork,
} from "@/lib/client-work";

const Context = createContext<ClientWork>(emptyClientWork);
const key = ["client-work"];

export function ClientProvider({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const cache = useQueryClient();
  const query = useQuery({
    queryKey: key,
    queryFn: () => apiGet<ClientWork>("/api/client-work"),
    refetchOnWindowFocus: "always",
    refetchInterval: (query) =>
      query.state.data?.campaigns.length ? 10000 : false,
  });
  const active = query.data?.active;
  useEffect(() => {
    if (active) void cache.invalidateQueries({ queryKey: key });
  }, [cache, pathname, active]);
  return (
    <Context.Provider value={query.data ?? emptyClientWork}>
      {query.error && (
        <p role="alert">
          Client assignments could not be refreshed. Check your selection before
          saving.
        </p>
      )}
      {children}
    </Context.Provider>
  );
}

export function useClientWork() {
  return useContext(Context);
}

export function useSaveClientWork() {
  const cache = useQueryClient();
  return useMutation({
    mutationFn: (next: ClientWork) =>
      apiPost<ClientWork>("/api/client-work", next),
    onSuccess: (work) => cache.setQueryData(key, work),
    onError: (error) => {
      toast.error(error.message);
      void cache.invalidateQueries({ queryKey: key });
    },
  });
}

export function ActiveClient() {
  const work = useClientWork();
  if (!work.active) return null;
  return (
    <p className="text-primary pr-8 text-xs font-semibold break-words">
      Active campaign · {campaignLabel(work, work.active)}
    </p>
  );
}
