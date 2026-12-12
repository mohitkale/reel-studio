"use client";

import Link from "next/link";
import { PostPlanner } from "@/components/projects/post-planner";
import { ClientManager } from "@/components/projects/client-manager";
import { ProjectsLibrary } from "@/components/projects/projects-library";

export default function LibraryPage() {
  return (
    <>
      <div className="mb-3 flex justify-end">
        <Link href="/series" className="text-sm underline">
          Browse Series &amp; channels
        </Link>
      </div>
      <ClientManager />
      <PostPlanner />
      <ProjectsLibrary />
    </>
  );
}
