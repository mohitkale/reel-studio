import type { Metadata } from "next";
import "@fontsource-variable/geist";
import "@fontsource-variable/geist-mono";
import "./globals.css";

import { ClientProvider } from "@/hooks/client-work";
import { ClientSwitcher } from "@/components/projects/client-manager";
import { Providers } from "@/components/providers";
import { Sidebar } from "@/components/shell/sidebar";
import { SidebarProvider } from "@/components/shell/sidebar-context";
import { Topbar } from "@/components/shell/topbar";
import { GlobalHotkeys } from "@/components/shell/global-hotkeys";
import { Toaster } from "@/components/ui/sonner";

export const metadata: Metadata = {
  title: "Reel Studio",
  description: "Local-first AI short-form video studio",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" suppressHydrationWarning className="h-full antialiased">
      <body className="min-h-full">
        <Providers>
          <a
            href="#main-content"
            className="focus:bg-background focus:ring-ring sr-only focus:not-sr-only focus:fixed focus:top-4 focus:left-4 focus:z-50 focus:rounded-md focus:px-4 focus:py-2 focus:text-sm focus:font-medium focus:ring-2"
          >
            Skip to content
          </a>
          <ClientProvider>
            <SidebarProvider>
              <div className="flex h-dvh overflow-hidden">
                <Sidebar />
                <div className="flex min-w-0 flex-1 flex-col">
                  <Topbar />
                  <ClientSwitcher />
                  <main id="main-content" className="flex-1 overflow-y-auto">
                    <div className="mx-auto w-full max-w-[120rem] px-4 py-6 sm:px-6">
                      {children}
                    </div>
                  </main>
                </div>
              </div>
            </SidebarProvider>
          </ClientProvider>
          <GlobalHotkeys />
          <Toaster richColors closeButton position="bottom-right" />
        </Providers>
      </body>
    </html>
  );
}
