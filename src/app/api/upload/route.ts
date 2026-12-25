import { NextRequest, NextResponse } from "next/server";
import crypto from "crypto";
import { auth } from "@/lib/auth";
import { checkRateLimit, buildRateLimitHeaders, RATE_LIMITS } from "@/lib/rate-limit";
import { getRequestMeta, verifyKybUploadToken } from "@/lib/security-guards";
import {
  uploadPrivateKybDocument,
  uploadPublicImage,
} from "@/lib/supabase-storage";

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

    // Sans session, seul le dépôt KYB muni d'un jeton temporaire signé HMAC est autorisé
    if (!session?.user?.id) {
      if (!isKyb) {
        return NextResponse.json(
          { error: "Authentification requise pour téléverser un fichier." },
          { status: 401 }
        );
      }

      const kybToken = formData.get("kybToken");
      if (typeof kybToken !== "string" || !verifyKybUploadToken(kybToken)) {
        return NextResponse.json(
          { error: "Jeton de téléversement KYB invalide ou expiré. Veuillez recharger la page." },
          { status: 401 }
        );
      }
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

    // Limite de taille : 10 Mo max, fichier non vide
    const MAX_SIZE = 10 * 1024 * 1024;
    if (file.size <= 0 || file.size > MAX_SIZE) {
      return NextResponse.json(
        { error: "La taille du fichier doit être comprise entre 1 octet et 10 Mo." },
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

    const filename = `${crypto.randomUUID()}${verified.ext}`;

    const fileUrl = isKyb
      ? await uploadPrivateKybDocument({
          filename,
          buffer,
          contentType: verified.mime,
        })
      : await uploadPublicImage({
          objectPath: filename,
          buffer,
          contentType: verified.mime,
        });

    return NextResponse.json({ success: true, url: fileUrl });
  } catch (error) {
    console.error("Erreur upload fichier:", error);
    return NextResponse.json({ error: "Échec du téléchargement du fichier" }, { status: 500 });
  }
}
