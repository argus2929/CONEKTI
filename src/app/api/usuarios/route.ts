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
import { apiSuccess, handleError, requireFields, HttpError, parsePagination } from "@/lib/api-utils";

interface AccesoInput {
  sistemaId: string;
  permiso?: Permiso;
}

// GET /api/usuarios — Listar usuarios (solo ADMIN)
export async function GET(req: NextRequest) {
  try {
    const session = await getSession();
    requireAdmin(session);

    const { searchParams } = new URL(req.url);
    const { skip, limit, page } = parsePagination(searchParams);
    const search = searchParams.get("search") || "";
    const rol = searchParams.get("rol") || "";
    const sistemaId = searchParams.get("sistemaId") || "";
    const activoParam = searchParams.get("activo");

    const where: Record<string, unknown> = {};
    if (search) {
      where.OR = [
        { nombre: { contains: search } },
        { email: { contains: search } },
      ];
    }
    if (rol) where.rol = rol;
    if (activoParam === "true") where.activo = true;
    if (activoParam === "false") where.activo = false;
    if (sistemaId) where.sistemasAcceso = { some: { sistemaId, activo: true } };

    const [rows, total, porRol] = await Promise.all([
      prisma.usuario.findMany({
        where: where as never,
        skip,
        take: limit,
        orderBy: [{ activo: "desc" }, { creadoEn: "desc" }],
        include: {
          asesor: { select: { id: true, codigoAsesor: true } },
          sistemasAcceso: {
            include: { sistema: { select: { id: true, nombre: true } } },
          },
        },
      }),
      prisma.usuario.count({ where: where as never }),
      prisma.usuario.groupBy({ by: ["rol"], _count: { _all: true } }),
    ]);

    // Nunca exponer el hash de la contraseña.
    const data = rows.map(({ password, ...rest }) => rest);

    const resumen = {
      total,
      porRol: Object.fromEntries(porRol.map((g) => [g.rol, g._count._all])),
      activos: await prisma.usuario.count({ where: { activo: true } }),
    };

    return apiSuccess({ data, total, page, limit, totalPages: Math.ceil(total / limit), resumen });
  } catch (err: unknown) {
    return handleError(err);
  }
}

// POST /api/usuarios — Crear usuario staff con acceso por sistema (solo ADMIN)
export async function POST(req: NextRequest) {
  try {
    const session = await getSession();
    requireAdmin(session);

    const body = await req.json();
    requireFields(body, ["nombre", "email", "password", "rol"]);

    const rol = body.rol as Rol;
    if (!ROLES.includes(rol)) {
      throw new HttpError(`Rol inválido. Debe ser uno de: ${ROLES.join(", ")}`, 422);
    }
    if (rol === "ASESOR") {
      throw new HttpError(
        "Los asesores se crean desde el módulo Asesores (llevan socio, comisiones y links).",
        422
      );
    }

    const accesos: AccesoInput[] = Array.isArray(body.sistemas) ? body.sistemas : [];
    for (const a of accesos) {
      if (a.permiso && !PERMISOS.includes(a.permiso)) {
        throw new HttpError(`Permiso inválido: ${a.permiso}`, 422);
      }
    }

    const hashed = await hashPassword(body.password);

    const usuario = await prisma.$transaction(async (tx) => {
      const nuevo = await tx.usuario.create({
        data: {
          nombre: body.nombre,
          email: body.email,
          password: hashed,
          rol,
          telefono: body.telefono || null,
        },
      });

      if (accesos.length > 0) {
        await tx.usuarioSistema.createMany({
          data: accesos.map((a) => ({
            usuarioId: nuevo.id,
            sistemaId: a.sistemaId,
            permiso: a.permiso || "LECTURA",
          })),
        });
      }

      return nuevo;
    });

    const { password, ...safe } = usuario;
    return apiSuccess(safe, 201);
  } catch (err: unknown) {
    return handleError(err);
  }
}
