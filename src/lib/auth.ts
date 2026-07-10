import { prisma } from "./prisma";
import bcrypt from "bcryptjs";
import jwt from "jsonwebtoken";
import { cookies } from "next/headers";
import { HttpError } from "./api-utils";

const JWT_SECRET = process.env.JWT_SECRET || "conekti-secret-key-cambiar-en-produccion";
const TOKEN_EXPIRY = "24h";
const SALT_ROUNDS = 10;

// ─── Roles del sistema ─────────────────────────────────────
export const ROLES = ["ADMIN", "ASESOR", "OPERADOR", "SOPORTE", "SOLO_LECTURA"] as const;
export type Rol = (typeof ROLES)[number];

/** Roles que pueden entrar al panel administrativo (todo lo que no es ASESOR). */
export const ROLES_STAFF: Rol[] = ["ADMIN", "OPERADOR", "SOPORTE", "SOLO_LECTURA"];

/** Permisos de acceso por sistema. */
export const PERMISOS = ["LECTURA", "ESCRITURA", "ADMIN"] as const;
export type Permiso = (typeof PERMISOS)[number];

// ─── Hash / Verify Password ───────────────────────────────
export async function hashPassword(password: string): Promise<string> {
  return bcrypt.hash(password, SALT_ROUNDS);
}

export async function verifyPassword(password: string, hash: string): Promise<boolean> {
  return bcrypt.compare(password, hash);
}

// ─── JWT Token ────────────────────────────────────────────
export function generateToken(payload: { userId: string; rol: string }): string {
  return jwt.sign(payload, JWT_SECRET, { expiresIn: TOKEN_EXPIRY });
}

export function verifyToken(token: string): { userId: string; rol: string } | null {
  try {
    return jwt.verify(token, JWT_SECRET) as { userId: string; rol: string };
  } catch {
    return null;
  }
}

// ─── Server-side session ──────────────────────────────────
export async function getSession() {
  const cookieStore = cookies();
  const token = cookieStore.get("conekti_token")?.value;
  if (!token) return null;

  const payload = verifyToken(token);
  if (!payload) return null;

  const usuario = await prisma.usuario.findUnique({
    where: { id: payload.userId },
    include: {
      asesor: {
        include: {
          socio: true,
          asesorSistemas: { include: { sistema: true } },
        },
      },
      sistemasAcceso: {
        where: { activo: true },
        include: { sistema: { select: { id: true, nombre: true } } },
      },
    },
  });

  if (!usuario || !usuario.activo) return null;

  return {
    userId: usuario.id,
    email: usuario.email,
    nombre: usuario.nombre,
    rol: usuario.rol as Rol,
    // Sistemas a los que este usuario (staff) tiene acceso explícito.
    sistemasAcceso: usuario.sistemasAcceso.map((us) => ({
      sistemaId: us.sistemaId,
      sistemaNombre: us.sistema.nombre,
      permiso: us.permiso as Permiso,
    })),
    asesor: usuario.asesor
      ? {
          id: usuario.asesor.id,
          codigoAsesor: usuario.asesor.codigoAsesor,
          socioId: usuario.asesor.socioId,
          socioNombre: usuario.asesor.socio.nombre,
          socioUbicacion: usuario.asesor.socio.ubicacion,
          sistemas: usuario.asesor.asesorSistemas
            .filter((as) => as.activo)
            .map((as) => ({
              sistemaId: as.sistemaId,
              sistemaNombre: as.sistema.nombre,
              comisionPorcentaje: as.comisionPorcentaje,
            })),
        }
      : null,
  };
}

export type Session = Awaited<ReturnType<typeof getSession>>;

// ─── Middleware helpers ────────────────────────────────────
export function requireAuth(session: Session): asserts session {
  if (!session) {
    throw new HttpError("No autenticado", 401);
  }
}

export function requireAdmin(session: Session) {
  requireAuth(session);
  if (session.rol !== "ADMIN") {
    throw new HttpError("Acceso denegado: se requiere rol ADMIN", 403);
  }
}

/** Exige que el usuario sea staff (cualquiera que no sea ASESOR). */
export function requireStaff(session: Session) {
  requireAuth(session);
  if (!ROLES_STAFF.includes(session.rol)) {
    throw new HttpError("Acceso denegado: se requiere personal interno", 403);
  }
}
