import { NextRequest, NextResponse } from "next/server";
import { writeFile, mkdir } from "fs/promises";
import path from "path";
import crypto from "crypto";
import { auth } from "@/lib/auth";
import { checkRateLimit, buildRateLimitHeaders, RATE_LIMITS } from "@/lib/rate-limit";
import { getRequestMeta } from "@/lib/security-guards";

type VerifiedFileType = {
  mime: string;
  ext: string;
};

function detectMagicBytes(buffer: Buffer): VerifiedFileType | null {
  if (buffer.length < 12) return null;

  // JPEG: FF D8 FF
  if (buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff) {
    return { mime: "image/jpeg", ext: ".jpg" };
  }

  // PNG: 89 50 4E 47 0D 0A 1A 0A
  if (
    buffer[0] === 0x89 &&
    buffer[1] === 0x50 &&
    buffer[2] === 0x4e &&
    buffer[3] === 0x47
  ) {
    return { mime: "image/png", ext: ".png" };
  }

  // WEBP: "RIFF" .... "WEBP"
  if (
    buffer.subarray(0, 4).toString("ascii") === "RIFF" &&
    buffer.subarray(8, 12).toString("ascii") === "WEBP"
  ) {
    return { mime: "image/webp", ext: ".webp" };
  }

  // PDF: "%PDF-"
  if (buffer.subarray(0, 5).toString("ascii") === "%PDF-") {
    return { mime: "application/pdf", ext: ".pdf" };
  }

  return null;
}

export async function POST(req: NextRequest) {
  try {
    const meta = await getRequestMeta();
    const formData = await req.formData();
    const scope = formData.get("scope");
    const isKyb = scope === "kyb";

    const rl = checkRateLimit(
      `upload:${isKyb ? "kyb" : "std"}:${meta.ipAddress}`,
      isKyb ? RATE_LIMITS.AUTH : RATE_LIMITS.API_MUTATION
    );
    if (!rl.allowed) {
      return NextResponse.json(
        { error: "Trop d'envois de fichiers. Veuillez réessayer plus tard." },
        { status: 429, headers: buildRateLimitHeaders(rl) }
      );
    }

    const session = await auth();

    // Seul le dépôt de dossier partenaire (KYB) est autorisé avant création de compte
    if (!session?.user?.id && !isKyb) {
      return NextResponse.json(
        { error: "Authentification requise pour téléverser un fichier." },
        { status: 401 }
      );
    }

    const file = formData.get("file");

    if (!(file instanceof File)) {
      return NextResponse.json({ error: "Aucun fichier reçu" }, { status: 400 });
    }

    const allowedTypes = ["image/jpeg", "image/png", "image/webp", "application/pdf"];
    if (!allowedTypes.includes(file.type)) {
      return NextResponse.json(
        { error: "Format non supporté. Veuillez envoyer une image (JPG, PNG, WEBP) ou un PDF." },
        { status: 400 }
      );
    }

    // Limite de taille : 10 Mo max
    const MAX_SIZE = 10 * 1024 * 1024;
    if (file.size > MAX_SIZE) {
      return NextResponse.json(
        { error: "Le fichier dépasse la taille maximale autorisée (10 Mo)." },
        { status: 400 }
      );
    }

    const bytes = await file.arrayBuffer();
    const buffer = Buffer.from(bytes);

    const verified = detectMagicBytes(buffer);
    if (!verified || verified.mime !== file.type) {
      return NextResponse.json(
        { error: "Contenu du fichier invalide ou incohérent avec son type déclaré." },
        { status: 400 }
      );
    }

    // Stockage privé hors public/ pour les documents KYB ; public/uploads pour les médias publics
    const uploadDir = isKyb
      ? path.join(process.cwd(), "storage", "kyb")
      : path.join(process.cwd(), "public", "uploads");
    await mkdir(uploadDir, { recursive: true });

    const filename = `${crypto.randomUUID()}${verified.ext}`;
    const filePath = path.join(uploadDir, filename);

    await writeFile(filePath, buffer);

    const fileUrl = isKyb
      ? `/api/admin/kyb/${filename}`
      : `/uploads/${filename}`;
    return NextResponse.json({ success: true, url: fileUrl });
  } catch (error) {
    console.error("Erreur upload fichier:", error);
    return NextResponse.json({ error: "Échec du téléchargement du fichier" }, { status: 500 });
  }
}
