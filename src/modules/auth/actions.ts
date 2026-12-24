"use server";

import prisma from "@/lib/prisma";
import bcrypt from "bcryptjs";
import { UserRole, AccountStatus } from "@prisma/client";
import { isValidAlgerianPhone, normalizeAlgerianPhone } from "@/lib/algeria-formatters";
import { getRequestMeta, sanitizeText } from "@/lib/security-guards";
import { checkRateLimit, RATE_LIMITS } from "@/lib/rate-limit";

export type RegisterState = {
  success: boolean;
  error?: string;
};

export async function registerUser(formData: FormData): Promise<RegisterState> {
  try {
    const meta = await getRequestMeta();
    const rl = checkRateLimit(`register:${meta.ipAddress}`, RATE_LIMITS.AUTH);
    if (!rl.allowed) {
      return {
        success: false,
        error: "Trop de tentatives d'inscription. Veuillez réessayer dans quelques minutes.",
      };
    }

    const rawName = (formData.get("name") as string) || "";
    const name = sanitizeText(rawName, 80);
    const email = (formData.get("email") as string)?.toLowerCase().trim();
    const rawPhone = (formData.get("phone") as string)?.trim() || "";
    const password = formData.get("password") as string;

    if (!name || !email || !rawPhone || !password) {
      return { success: false, error: "Tous les champs sont obligatoires." };
    }

    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      return { success: false, error: "Adresse email invalide." };
    }

    if (!isValidAlgerianPhone(rawPhone)) {
      return { success: false, error: "Numéro de téléphone algérien invalide." };
    }
    const phone = normalizeAlgerianPhone(rawPhone);

    if (password.length < 8 || password.length > 72) {
      return {
        success: false,
        error: "Le mot de passe doit contenir entre 8 et 72 caractères.",
      };
    }

    const existingAccount = await prisma.user.findFirst({
      where: {
        OR: [{ email }, { phone }],
      },
      select: { id: true },
    });
    if (existingAccount) {
      return {
        success: false,
        error: "Impossible de créer le compte avec ces informations. Vérifiez vos données ou connectez-vous.",
      };
    }

    const passwordHash = await bcrypt.hash(password, 12);

    await prisma.user.create({
      data: {
        name,
        email,
        phone,
        passwordHash,
        role: UserRole.CUSTOMER,
        status: AccountStatus.ACTIVE,
        emailVerified: new Date(),
      },
    });

    return { success: true };
  } catch (error) {
    console.error("Erreur registerUser:", error);
    return { success: false, error: "Une erreur est survenue lors de l'inscription." };
  }
}
