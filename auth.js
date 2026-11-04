import NextAuth from "next-auth";
import Credentials from "next-auth/providers/credentials";
import bcrypt from "bcryptjs";
import { db } from "./lib/db";
import { authProvider } from "./lib/ldap-config.js";
import { authenticateLdap, provisionLdapUser } from "./lib/ldap-auth.js";
export const { handlers, auth, signIn, signOut } = NextAuth({
  trustHost: true,
  logger: {
    error() { console.error("[auth] Autentikasi gagal; periksa konfigurasi server."); },
    warn() { console.warn("[auth] Periksa konfigurasi autentikasi server."); },
  },
  pages: { signIn: "/login" },
  session: { strategy: "jwt", maxAge: 8 * 60 * 60 },
  providers: [
    Credentials({
      credentials: { username: {}, email: {}, password: {} },
      async authorize(credentials) {
        if (authProvider() === "ldap") {
          try {
            const profile = await authenticateLdap(credentials.username, credentials.password);
            if (!profile) return null;
            const user = await provisionLdapUser(db, profile);
            return { id: user.id, name: user.name, email: user.email };
          } catch {
            console.error("[auth] Login LDAP gagal; periksa konfigurasi, koneksi, atau konflik akun.");
            return null;
          }
        }
        if (
          typeof credentials.email !== "string" ||
          typeof credentials.password !== "string" ||
          credentials.password.length > 200
        )
          return null;
        const user = await db.user.findUnique({
          where: { email: credentials.email.toLowerCase().trim() },
        });
        if (
          !user || user.ldapId || !user.passwordHash ||
          !(await bcrypt.compare(credentials.password, user.passwordHash))
        )
          return null;
        return { id: user.id, name: user.name, email: user.email };
      },
    }),
  ],
  callbacks: {
    jwt({ token, user }) {
      if (user) token.id = user.id;
      return token;
    },
    session({ session, token }) {
      session.user.id = token.id;
      return session;
    },
  },
});
