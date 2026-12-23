import { NextRequest, NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import prisma from "@/lib/prisma";
import { writeFile, mkdir } from "fs/promises";
import path from "path";
import crypto from "crypto";
import {
  parseMenuTextToStructuredCategories,
  TranscribedMenuPayloadSchema,
  type TranscribedMenuCategory,
} from "@/modules/pro/menu-transcription";

function detectImageMagicBytes(buffer: Buffer): { mime: string; ext: string } | null {
  if (buffer.length < 12) return null;
  if (buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff) {
    return { mime: "image/jpeg", ext: ".jpg" };
  }
  if (
    buffer[0] === 0x89 &&
    buffer[1] === 0x50 &&
    buffer[2] === 0x4e &&
    buffer[3] === 0x47
  ) {
    return { mime: "image/png", ext: ".png" };
  }
  if (
    buffer.subarray(0, 4).toString("ascii") === "RIFF" &&
    buffer.subarray(8, 12).toString("ascii") === "WEBP"
  ) {
    return { mime: "image/webp", ext: ".webp" };
  }
  return null;
}

const TRANSCRIPTION_PROMPT = `Tu es un assistant spécialisé en numérisation de cartes de restaurants algériens (GoResto).
Analyse cette photo de menu et extrais toutes les catégories et tous les plats avec leurs prix en Dinars Algériens (DA / DZD).
Réponds STRICTEMENT en JSON valide respectant ce format :
{
  "categories": [
    {
      "nameFr": "Nom de la catégorie en français",
      "nameAr": "الاسم بالعربية (optionnel ou null)",
      "items": [
        {
          "nameFr": "Nom du plat en français",
          "nameAr": "اسم الطبق (optionnel ou null)",
          "description": "Description courte ou ingrédients (optionnel ou null)",
          "priceDZD": 1200,
          "station": "HOT_KITCHEN"
        }
      ]
    }
  ]
}
Règles :
- "priceDZD" doit être un entier positif en Dinars Algériens (ex: 1200).
- "station" doit être une des valeurs : "HOT_KITCHEN", "COLD_KITCHEN", "BAR", "PASTRY", "GRILL".
- Ne invente aucun plat qui n'est pas sur la photo.`;

const GEMINI_VISION_MODELS = [
  "gemini-3.1-flash-lite",
  "gemini-3-flash-preview",
  "gemini-flash-latest",
];

async function transcribeWithGemini(
  base64Data: string,
  mimeType: string,
  apiKey: string
): Promise<{ categories: TranscribedMenuCategory[] | null; errorDetail?: string }> {
  const errors: string[] = [];
  const cleanKey = apiKey.trim().replace(/^["']|["']$/g, "");
  const maskedKey = `${cleanKey.slice(0, 8)}...${cleanKey.slice(-4)}`;

  for (const model of GEMINI_VISION_MODELS) {
    const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${encodeURIComponent(
      cleanKey
    )}`;

    const response = await fetch(endpoint, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        contents: [
          {
            parts: [
              { text: TRANSCRIPTION_PROMPT },
              { inline_data: { mime_type: mimeType, data: base64Data } },
            ],
          },
        ],
        generationConfig: {
          temperature: 0.1,
          responseMimeType: "application/json",
        },
      }),
    });

    if (!response.ok) {
      const errBody = await response.text().catch(() => "");
      const msg = `${model} HTTP ${response.status}: ${errBody.slice(0, 140)}`;
      console.error("[menu/transcribe]", maskedKey, msg);
      errors.push(msg);
      continue;
    }

    const data = (await response.json()) as {
      candidates?: Array<{ content?: { parts?: Array<{ text?: string }> } }>;
    };
    const rawJson = data.candidates?.[0]?.content?.parts?.[0]?.text;
    if (!rawJson) {
      errors.push(`${model}: réponse vide`);
      continue;
    }

    try {
      const cleanedJson = rawJson
        .replace(/^```(?:json)?\s*/i, "")
        .replace(/```\s*$/i, "")
        .trim();
      const parsed = TranscribedMenuPayloadSchema.safeParse(JSON.parse(cleanedJson));
      if (parsed.success && parsed.data.categories.length > 0) {
        return { categories: parsed.data.categories };
      }
      errors.push(`${model}: JSON non conforme`);
    } catch {
      errors.push(`${model}: JSON invalide`);
    }
  }

  return {
    categories: null,
    errorDetail: `[clé ${maskedKey}] ${errors.join(" | ")}`,
  };
}

async function transcribeWithOpenAI(
  base64Data: string,
  mimeType: string,
  apiKey: string
): Promise<TranscribedMenuCategory[] | null> {
  const response = await fetch("https://api.openai.com/v1/chat/completions", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${apiKey}`,
    },
    body: JSON.stringify({
      model: "gpt-4o-mini",
      temperature: 0.1,
      response_format: { type: "json_object" },
      messages: [
        {
          role: "user",
          content: [
            { type: "text", text: TRANSCRIPTION_PROMPT },
            {
              type: "image_url",
              image_url: { url: `data:${mimeType};base64,${base64Data}` },
            },
          ],
        },
      ],
    }),
  });

  if (!response.ok) return null;
  const data = (await response.json()) as {
    choices?: Array<{ message?: { content?: string } }>;
  };
  const rawJson = data.choices?.[0]?.message?.content;
  if (!rawJson) return null;

  const parsed = TranscribedMenuPayloadSchema.safeParse(JSON.parse(rawJson));
  return parsed.success ? parsed.data.categories : null;
}

export async function POST(req: NextRequest) {
  try {
    const session = await auth();
    if (!session?.user?.id) {
      return NextResponse.json({ error: "Authentification requise." }, { status: 401 });
    }

    const formData = await req.formData();
    const restaurantId = formData.get("restaurantId");
    const file = formData.get("file");
    const rawText = formData.get("rawText");

    if (typeof restaurantId !== "string" || !restaurantId) {
      return NextResponse.json({ error: "restaurantId manquant." }, { status: 400 });
    }

    const restaurant = await prisma.restaurant.findUnique({
      where: { id: restaurantId },
      include: { members: { where: { userId: session.user.id } } },
    });

    if (
      !restaurant ||
      (session.user.role !== "SUPER_ADMIN" && restaurant.members.length === 0)
    ) {
      return NextResponse.json({ error: "Accès refusé." }, { status: 403 });
    }

    let imageUrl: string | null = null;
    let imageBuffer: Buffer | null = null;
    let verifiedMime: string | null = null;

    if (file instanceof File && file.size > 0) {
      if (file.size > 10 * 1024 * 1024) {
        return NextResponse.json(
          { error: "La photo dépasse la taille maximale de 10 Mo." },
          { status: 400 }
        );
      }

      const arrayBuffer = await file.arrayBuffer();
      imageBuffer = Buffer.from(arrayBuffer);
      const verified = detectImageMagicBytes(imageBuffer);
      if (!verified) {
        return NextResponse.json(
          { error: "Format d'image invalide. Envoyez un JPG, PNG ou WEBP." },
          { status: 400 }
        );
      }
      verifiedMime = verified.mime;

      const uploadDir = path.join(process.cwd(), "public", "uploads", "menus");
      await mkdir(uploadDir, { recursive: true });
      const filename = `menu-${crypto.randomBytes(8).toString("hex")}${verified.ext}`;
      await writeFile(path.join(uploadDir, filename), imageBuffer);
      imageUrl = `/uploads/menus/${filename}`;
    }

    // 1. Si texte brut fourni, on le parse directement
    if (typeof rawText === "string" && rawText.trim().length > 0) {
      const parsedCategories = parseMenuTextToStructuredCategories(rawText);
      return NextResponse.json({
        success: true,
        mode: "text_parser",
        imageUrl,
        categories: parsedCategories,
      });
    }

    // 2. Si photo fournie, tentative de transcription IA Vision (Gemini ou OpenAI)
    if (imageBuffer && verifiedMime) {
      const base64 = imageBuffer.toString("base64");

      const geminiKey = process.env.GEMINI_API_KEY;
      const openaiKey = process.env.OPENAI_API_KEY;
      let visionErrorDetail: string | undefined;

      if (geminiKey) {
        const result = await transcribeWithGemini(base64, verifiedMime, geminiKey);
        if (result.categories && result.categories.length > 0) {
          return NextResponse.json({
            success: true,
            mode: "ai_vision",
            imageUrl,
            categories: result.categories,
          });
        }
        visionErrorDetail = result.errorDetail;
      }

      if (openaiKey) {
        const categories = await transcribeWithOpenAI(base64, verifiedMime, openaiKey);
        if (categories && categories.length > 0) {
          return NextResponse.json({
            success: true,
            mode: "ai_vision",
            imageUrl,
            categories,
          });
        }
      }

      const hasAnyKey = Boolean(geminiKey || openaiKey);

      // 3. Fallback sans clé API Vision ou en cas d'erreur temporaire API
      return NextResponse.json({
        success: true,
        mode: "manual_assist",
        imageUrl,
        categories: [],
        notice: hasAnyKey
          ? `Photo chargée, mais la transcription IA a échoué temporairement (${visionErrorDetail ?? "réessayez dans quelques secondes"}). Vous pouvez réessayer ou coller le texte ci-dessous.`
          : "Photo chargée ! Aucune clé Vision IA (GEMINI_API_KEY / OPENAI_API_KEY) n'est configurée sur le serveur : collez le texte de votre carte ci-dessous pour la structurer automatiquement ou ajoutez vos plats côte à côte.",
      });
    }

    return NextResponse.json(
      { error: "Veuillez envoyer une photo de menu ou du texte à transcrire." },
      { status: 400 }
    );
  } catch (error) {
    console.error("Erreur /api/pro/menu/transcribe:", error);
    return NextResponse.json(
      { error: "Erreur lors de la transcription du menu." },
      { status: 500 }
    );
  }
}
