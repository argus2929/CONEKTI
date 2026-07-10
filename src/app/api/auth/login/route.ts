import { NextRequest } from "next/server";
import { prisma } from "@/lib/prisma";
import { hashPassword, verifyPassword, generateToken } from "@/lib/auth";
import { apiError, apiSuccess } from "@/lib/api-utils";
import { cookies } from "next/headers";

// POST /api/auth/login
export async function POST(req: NextRequest) {
  try {
    const { email, password } = await req.json();

    if (!email || !password) {
      return apiError("Email y contraseña son requeridos");
    }

    const usuario = await prisma.usuario.findUnique({
      where: { email },
      include: { asesor: true },
    });

    if (!usuario || !usuario.activo) {
      return apiError("Credenciales inválidas", 401);
    }

    const valid = await verifyPassword(password, usuario.password);
    if (!valid) {
      return apiError("Credenciales inválidas", 401);
    }

    const token = generateToken({ userId: usuario.id, rol: usuario.rol });

    // Guardar sesión en BD
    await prisma.sesion.create({
      data: {
        token,
        usuarioId: usuario.id,
        expira: new Date(Date.now() + 24 * 60 * 60 * 1000),
      },
    });

    // Setear cookie
    const cookieStore = cookies();
    cookieStore.set("conekti_token", token, {
      httpOnly: true,
      secure: process.env.NODE_ENV === "production",
      sameSite: "lax",
      maxAge: 60 * 60 * 24, // 24 horas
      path: "/",
    });

    return apiSuccess({
      token,
      usuario: {
        id: usuario.id,
        email: usuario.email,
        nombre: usuario.nombre,
        rol: usuario.rol,
        asesorId: usuario.asesor?.id || null,
      },
    });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : "Error interno";
    return apiError(message, 500);
  }
}
