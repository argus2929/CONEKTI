import { NextRequest } from "next/server";
import { prisma } from "@/lib/prisma";
import {
  getSession,
  requireAdmin,
  hashPassword,
  ROLES,
  PERMISOS,
  type Rol,
  type Permiso,
} from "@/lib/auth";
import { apiSuccess, handleError, HttpError } from "@/lib/api-utils";

interface AccesoInput {
  sistemaId: string;
  permiso?: Permiso;
}

/** Impide dejar el sistema sin ningún ADMIN activo. */
async function assertNoRompeUltimoAdmin(userId: string) {
  const otrosAdmins = await prisma.usuario.count({
    where: { rol: "ADMIN", activo: true, id: { not: userId } },
  });
  if (otrosAdmins === 0) {
    throw new HttpError("No puedes dejar el sistema sin un administrador activo.", 409);
  }
}

// GET /api/usuarios/[id]
export async function GET(_req: NextRequest, { params }: { params: { id: string } }) {
  try {
    const session = await getSession();
    requireAdmin(session);

    const usuario = await prisma.usuario.findUnique({
      where: { id: params.id },
      include: {
        asesor: { select: { id: true, codigoAsesor: true } },
        sistemasAcceso: { include: { sistema: { select: { id: true, nombre: true } } } },
      },
    });
    if (!usuario) throw new HttpError("Usuario no encontrado", 404);

    const { password, ...safe } = usuario;
    return apiSuccess(safe);
  } catch (err: unknown) {
    return handleError(err);
  }
}

// PATCH /api/usuarios/[id] — Editar usuario, resetear contraseña y accesos por sistema
export async function PATCH(req: NextRequest, { params }: { params: { id: string } }) {
  try {
    const session = await getSession();
    requireAdmin(session);

    const id = params.id;
    const body = await req.json();

    const actual = await prisma.usuario.findUnique({
      where: { id },
      include: { asesor: { select: { id: true } } },
    });
    if (!actual) throw new HttpError("Usuario no encontrado", 404);

    const esAsesor = !!actual.asesor;
    const data: Record<string, unknown> = {};

    if (typeof body.nombre === "string" && body.nombre.trim()) data.nombre = body.nombre.trim();
    if (typeof body.email === "string" && body.email.trim()) data.email = body.email.trim();
    if (body.telefono !== undefined) data.telefono = body.telefono || null;

    // Cambio de rol — con guardas
    if (body.rol !== undefined && body.rol !== actual.rol) {
      const nuevoRol = body.rol as Rol;
      if (!ROLES.includes(nuevoRol)) throw new HttpError(`Rol inválido: ${body.rol}`, 422);
      if (esAsesor) throw new HttpError("El rol de un asesor se gestiona desde el módulo Asesores.", 422);
      if (nuevoRol === "ASESOR") throw new HttpError("No se puede convertir en ASESOR desde aquí.", 422);
      if (id === session!.userId) throw new HttpError("No puedes cambiar tu propio rol.", 409);
      if (actual.rol === "ADMIN") await assertNoRompeUltimoAdmin(id);
      data.rol = nuevoRol;
    }

    // Activar / desactivar — con guardas
    if (body.activo !== undefined && body.activo !== actual.activo) {
      if (!body.activo) {
        if (id === session!.userId) throw new HttpError("No puedes desactivar tu propia cuenta.", 409);
        if (actual.rol === "ADMIN") await assertNoRompeUltimoAdmin(id);
      }
      data.activo = !!body.activo;
    }

    // Reseteo de contraseña (opcional)
    if (typeof body.password === "string" && body.password.trim()) {
      data.password = await hashPassword(body.password);
    }

    // Accesos por sistema: si viene el arreglo, se reemplaza por completo.
    let accesos: AccesoInput[] | null = null;
    if (Array.isArray(body.sistemas)) {
      accesos = body.sistemas;
      for (const a of accesos!) {
        if (a.permiso && !PERMISOS.includes(a.permiso)) {
          throw new HttpError(`Permiso inválido: ${a.permiso}`, 422);
        }
      }
    }

    const usuario = await prisma.$transaction(async (tx) => {
      const upd = await tx.usuario.update({ where: { id }, data });
      if (accesos !== null) {
        await tx.usuarioSistema.deleteMany({ where: { usuarioId: id } });
        if (accesos.length > 0) {
          await tx.usuarioSistema.createMany({
            data: accesos.map((a) => ({
              usuarioId: id,
              sistemaId: a.sistemaId,
              permiso: a.permiso || "LECTURA",
            })),
          });
        }
      }
      return upd;
    });

    const { password, ...safe } = usuario;
    return apiSuccess(safe);
  } catch (err: unknown) {
    return handleError(err);
  }
}

// DELETE /api/usuarios/[id] — Baja lógica (desactivar). No borra datos históricos.
export async function DELETE(_req: NextRequest, { params }: { params: { id: string } }) {
  try {
    const session = await getSession();
    requireAdmin(session);

    const id = params.id;
    if (id === session!.userId) throw new HttpError("No puedes desactivar tu propia cuenta.", 409);

    const actual = await prisma.usuario.findUnique({
      where: { id },
      include: { asesor: { select: { id: true } } },
    });
    if (!actual) throw new HttpError("Usuario no encontrado", 404);
    if (actual.rol === "ADMIN") await assertNoRompeUltimoAdmin(id);

    await prisma.$transaction(async (tx) => {
      await tx.usuario.update({ where: { id }, data: { activo: false } });
      // Mantener consistencia: si es asesor, también se desactiva su ficha.
      if (actual.asesor) {
        await tx.asesor.update({ where: { id: actual.asesor.id }, data: { activo: false } });
      }
    });

    return apiSuccess({ message: "Usuario desactivado" });
  } catch (err: unknown) {
    return handleError(err);
  }
}
