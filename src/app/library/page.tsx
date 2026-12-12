"use client";

import Link from "next/link";
import { ProjectsLibrary } from "@/components/projects/projects-library";

export default function LibraryPage() {
  return (
    <>
      <div className="mb-3 flex justify-end">
        <Link href="/series" className="text-sm underline">
          Browse Series &amp; channels
        </Link>
      </div>
      <ProjectsLibrary />
    </>
  );
}
