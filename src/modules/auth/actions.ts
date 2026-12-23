"use server";

import prisma from "@/lib/prisma";
import bcrypt from "bcryptjs";
import { UserRole, AccountStatus } from "@prisma/client";
import { isValidAlgerianPhone, normalizeAlgerianPhone } from "@/lib/algeria-formatters";
import { sanitizeText } from "@/lib/security-guards";

export type RegisterState = {
  success: boolean;
  error?: string;
};

export async function registerUser(formData: FormData): Promise<RegisterState> {
  try {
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

    if (password.length < 6) {
      return { success: false, error: "Le mot de passe doit contenir au moins 6 caractères." };
    }

    const existingEmail = await prisma.user.findUnique({
      where: { email },
      select: { id: true },
    });
    if (existingEmail) {
      return { success: false, error: "Cette adresse email est déjà enregistrée." };
    }

    const existingPhone = await prisma.user.findUnique({
      where: { phone },
      select: { id: true },
    });
    if (existingPhone) {
      return { success: false, error: "Ce numéro de téléphone est déjà enregistré." };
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
