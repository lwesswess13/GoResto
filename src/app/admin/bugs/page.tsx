import { redirect } from "next/navigation";
import { auth } from "@/lib/auth";
import prisma from "@/lib/prisma";
import { AdminBugsClient } from "@/components/admin/AdminBugsClient";
import { Bug } from "lucide-react";

export const dynamic = "force-dynamic";

export default async function AdminBugsPage() {
  const session = await auth();
  if (!session?.user?.id || session.user.role !== "SUPER_ADMIN") {
    redirect("/admin");
  }

  const bugs = await prisma.bugReport.findMany({
    orderBy: { createdAt: "desc" },
    take: 50,
  });

  return (
    <div className="min-h-screen bg-background text-foreground p-4 sm:p-8 space-y-6">
      <div className="border-b border-border pb-4">
        <h1 className="text-2xl font-extrabold flex items-center gap-2.5">
          <Bug className="h-6 w-6 text-[#F59E0B]" />
          <span>Boucle AI Bug-Fix (Human-in-the-Loop)</span>
        </h1>
        <p className="mt-1 text-xs text-muted-foreground">
          Inspectez les Pull Requests générées par l&apos;agent IA sur branche isolée avant tout merge sur <code className="text-[#F59E0B]">main</code>.
        </p>
      </div>

      <AdminBugsClient
        initialBugs={bugs.map((b) => ({
          id: b.id,
          title: b.title,
          description: b.description,
          pageUrl: b.pageUrl,
          consoleErrors: b.consoleErrors,
          userAgent: b.userAgent,
          viewport: b.viewport,
          status: b.status,
          aiSummary: b.aiSummary,
          aiPatchDiff: b.aiPatchDiff,
          prNumber: b.prNumber,
          prUrl: b.prUrl,
          branchName: b.branchName,
          previewUrl: b.previewUrl,
          createdAt: b.createdAt.toISOString(),
        }))}
      />
    </div>
  );
}
