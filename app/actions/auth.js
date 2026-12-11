"use server";
import bcrypt from "bcryptjs";
import { redirect } from "next/navigation";
import { prisma } from "@/lib/db";
import { createSession, destroySession, HOME } from "@/lib/auth";

export async function login(_prevState, formData) {
  const username = String(formData.get("username") || "").trim();
  const password = String(formData.get("password") || "");
  const user = username ? await prisma.user.findUnique({ where: { username } }) : null;
  const cocok = user ? await bcrypt.compare(password, user.passwordHash) : false;
  if (!user || !cocok) return { error: "salah" };
  if (!user.aktif) return { error: "nonaktif" };
  await createSession(user);
  return { redirectTo: HOME[user.role] };
}

export async function logout() {
  await destroySession();
  redirect("/login");
}
