"use server";

import prisma from "@/lib/prisma";
import { auth } from "@/lib/auth";
import { revalidatePath } from "next/cache";
import { sendTelegramAdminAlert } from "@/lib/notifications";

async function requireSuperAdmin() {
  const session = await auth();
  if (!session?.user?.id || session.user.role !== "SUPER_ADMIN") {
    throw new Error("Accès refusé : privilèges SUPER_ADMIN requis.");
  }
  return session.user;
}

function getGithubConfig() {
  const token = process.env.GITHUB_PAT?.trim();
  const owner = process.env.GITHUB_REPO_OWNER?.trim();
  const repo = process.env.GITHUB_REPO_NAME?.trim();
  if (!token || !owner || !repo) {
    throw new Error(
      "Configuration GitHub manquante (GITHUB_PAT, GITHUB_REPO_OWNER, GITHUB_REPO_NAME)."
    );
  }
  return { token, owner, repo };
}

export async function approveAndMergeBugFix(
  bugId: string
): Promise<{ success: boolean; error?: string }> {
  try {
    await requireSuperAdmin();
    const { token, owner, repo } = getGithubConfig();

    const bug = await prisma.bugReport.findUnique({ where: { id: bugId } });
    if (!bug || !bug.prNumber) {
      return { success: false, error: "Bug ou Pull Request introuvable." };
    }

    const mergeRes = await fetch(
      `https://api.github.com/repos/${encodeURIComponent(owner)}/${encodeURIComponent(repo)}/pulls/${bug.prNumber}/merge`,
      {
        method: "PUT",
        headers: {
          Authorization: `Bearer ${token}`,
          Accept: "application/vnd.github+json",
          "X-GitHub-Api-Version": "2022-11-28",
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          merge_method: "squash",
          commit_title: `fix(ai): ${bug.title} (#${bug.prNumber})`,
        }),
      }
    );

    if (!mergeRes.ok) {
      const details = await mergeRes.text();
      return {
        success: false,
        error: `Échec du merge GitHub (${mergeRes.status}): ${details.slice(0, 180)}`,
      };
    }

    await prisma.bugReport.update({
      where: { id: bug.id },
      data: { status: "MERGED" },
    });

    await sendTelegramAdminAlert({
      title: `🚀 Bug #${bug.id.slice(-6)} mergé — Déploiement en cours`,
      details: `${bug.title}\nPR #${bug.prNumber} mergée sur main.`,
      adminPath: "/admin/bugs",
    });

    revalidatePath("/admin/bugs");
    return { success: true };
  } catch (error) {
    console.error("Erreur approveAndMergeBugFix:", error);
    return {
      success: false,
      error: error instanceof Error ? error.message : "Erreur lors du merge.",
    };
  }
}

export async function rejectBugFix(
  bugId: string
): Promise<{ success: boolean; error?: string }> {
  try {
    await requireSuperAdmin();
    const { token, owner, repo } = getGithubConfig();

    const bug = await prisma.bugReport.findUnique({ where: { id: bugId } });
    if (!bug) {
      return { success: false, error: "Signalement introuvable." };
    }

    if (bug.prNumber) {
      await fetch(
        `https://api.github.com/repos/${encodeURIComponent(owner)}/${encodeURIComponent(repo)}/pulls/${bug.prNumber}`,
        {
          method: "PATCH",
          headers: {
            Authorization: `Bearer ${token}`,
            Accept: "application/vnd.github+json",
            "X-GitHub-Api-Version": "2022-11-28",
            "Content-Type": "application/json",
          },
          body: JSON.stringify({ state: "closed" }),
        }
      );
    }

    if (bug.branchName) {
      await fetch(
        `https://api.github.com/repos/${encodeURIComponent(owner)}/${encodeURIComponent(repo)}/git/refs/heads/${encodeURIComponent(bug.branchName)}`,
        {
          method: "DELETE",
          headers: {
            Authorization: `Bearer ${token}`,
            Accept: "application/vnd.github+json",
            "X-GitHub-Api-Version": "2022-11-28",
          },
        }
      );
    }

    await prisma.bugReport.update({
      where: { id: bug.id },
      data: { status: "REJECTED" },
    });

    revalidatePath("/admin/bugs");
    return { success: true };
  } catch (error) {
    console.error("Erreur rejectBugFix:", error);
    return {
      success: false,
      error: error instanceof Error ? error.message : "Erreur lors du rejet.",
    };
  }
}
