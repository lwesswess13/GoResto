import NextAuth from "next-auth";
import { PrismaAdapter } from "@auth/prisma-adapter";
import Credentials from "next-auth/providers/credentials";
import prisma from "@/lib/prisma";
import bcrypt from "bcryptjs";
import { UserRole, AccountStatus } from "@prisma/client";
import { logAuditEvent } from "@/modules/audit/audit-logger";

export const { handlers, auth, signIn, signOut } = NextAuth({
  adapter: PrismaAdapter(prisma),
  trustHost: true,
  session: {
    strategy: "jwt",
    maxAge: 7 * 24 * 60 * 60, // 7 jours
    updateAge: 24 * 60 * 60, // Rafraîchissement toutes les 24h
  },
  pages: {
    signIn: "/login",
  },
  providers: [
    Credentials({
      name: "credentials",
      credentials: {
        email: { label: "Email", type: "email" },
        password: { label: "Mot de passe", type: "password" },
      },
      async authorize(credentials) {
        if (!credentials?.email || !credentials?.password) {
          return null;
        }

        const email = (credentials.email as string).toLowerCase().trim();
        const user = await prisma.user.findUnique({
          where: { email },
        });

        if (!user || !user.passwordHash) {
          return null;
        }

        const isValid = await bcrypt.compare(
          credentials.password as string,
          user.passwordHash
        );
        if (!isValid) {
          await logAuditEvent({
            action: "USER_LOGIN_FAILED",
            actorId: user.id,
            resourceId: user.id,
            metadata: { reason: "INVALID_PASSWORD" },
          });
          return null;
        }

        // VÉRIFICATION DE SÉCURITÉ : Compte en attente ou suspendu
        if (user.status === AccountStatus.PENDING_VERIFICATION) {
          throw new Error("PENDING_VERIFICATION");
        }

        if (user.status === AccountStatus.SUSPENDED) {
          throw new Error("SUSPENDED");
        }

        return {
          id: user.id,
          name: user.name,
          email: user.email,
          role: user.role,
        };
      },
    }),
  ],
  callbacks: {
    async jwt({ token, user, trigger }) {
      const ROLE_REFRESH_TTL_MS = 10 * 60 * 1000; // 10 minutes
      const now = Date.now();
      const roleCheckedAt =
        typeof token.roleCheckedAt === "number" ? token.roleCheckedAt : 0;

      if (user) {
        token.id = user.id;
        token.role = (user as { role?: UserRole }).role;
        token.roleCheckedAt = now;
      } else if (
        token.id &&
        (trigger === "update" ||
          !roleCheckedAt ||
          now - roleCheckedAt > ROLE_REFRESH_TTL_MS)
      ) {
        const dbUser = await prisma.user.findUnique({
          where: { id: token.id as string },
          select: { role: true, status: true },
        });
        if (!dbUser || dbUser.status === AccountStatus.SUSPENDED) {
          return null;
        }
        token.role = dbUser.role;
        token.roleCheckedAt = now;
      }
      return token;
    },
    async session({ session, token }) {
      if (session.user) {
        session.user.id = token.id as string;
        session.user.role = token.role as UserRole;
      }
      return session;
    },
  },
});
