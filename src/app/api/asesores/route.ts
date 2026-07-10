import { NextRequest } from "next/server";
import { prisma } from "@/lib/prisma";
import { getSession, requireAdmin, hashPassword } from "@/lib/auth";
import { apiError, apiSuccess, parsePagination, handleError, requireFields } from "@/lib/api-utils";

// GET /api/asesores — Listar asesores
export async function GET(req: NextRequest) {
  try {
    const session = await getSession();
    if (!session) return apiError("No autenticado", 401);

    const { searchParams } = new URL(req.url);
    const { skip, limit, page } = parsePagination(searchParams);
    const search = searchParams.get("search") || "";
    const socioId = searchParams.get("socioId");

    // Si es ASESOR, solo ve sus propios datos
    const where: Record<string, unknown> = { activo: true };
    if (session.rol === "ASESOR" && session.asesor) {
      where.id = session.asesor.id;
    }
    if (socioId) where.socioId = socioId;
    if (search) {
      where.OR = [
        { codigoAsesor: { contains: search } },
        { usuario: { nombre: { contains: search } } },
      ];
    }

    const [data, total] = await Promise.all([
      prisma.asesor.findMany({
        where: where as any,
        skip,
        take: limit,
        orderBy: { codigoAsesor: "asc" },
        include: {
          usuario: { select: { id: true, email: true, nombre: true } },
          socio: { select: { id: true, nombre: true, ubicacion: true } },
          asesorSistemas: {
            where: { activo: true },
            include: { sistema: { select: { id: true, nombre: true } } },
          },
          _count: { select: { ventas: true } },
        },
      }),
      prisma.asesor.count({ where: where as any }),
    ]);

    return apiSuccess({ data, total, page, limit, totalPages: Math.ceil(total / limit) });
  } catch (err: unknown) {
    return handleError(err);
  }
}

// POST /api/asesores — Crear asesor (solo ADMIN)
export async function POST(req: NextRequest) {
  try {
    const session = await getSession();
    requireAdmin(session);

    const body = await req.json();
    requireFields(body, ["nombre", "email", "codigoAsesor", "socioId"]);

    const hashedPassword = await hashPassword(body.password || "conekti2024");
    const sistemas: { sistemaId: string; comisionPorcentaje?: number }[] = Array.isArray(body.sistemas)
      ? body.sistemas
      : [];

    // Todo en una sola transacción: si algo falla, no queda un usuario huérfano.
    const asesor = await prisma.$transaction(async (tx) => {
      const usuario = await tx.usuario.create({
        data: {
          email: body.email,
          password: hashedPassword,
          nombre: body.nombre,
          rol: "ASESOR",
        },
      });

      const nuevoAsesor = await tx.asesor.create({
        data: {
          usuarioId: usuario.id,
          socioId: body.socioId,
          codigoAsesor: body.codigoAsesor,
          telefono: body.telefono || null,
        },
      });

      for (const s of sistemas) {
        await tx.asesorSistema.create({
          data: {
            asesorId: nuevoAsesor.id,
            sistemaId: s.sistemaId,
            comisionPorcentaje: s.comisionPorcentaje || 0,
          },
        });

        // Link de venta único por cada sistema asignado
        const codigo = `LNK-${body.codigoAsesor}-${s.sistemaId.slice(0, 4)}-${Math.random()
          .toString(36)
          .substring(2, 6)
          .toUpperCase()}`;
        await tx.linkVenta.create({
          data: {
            sistemaId: s.sistemaId,
            asesorId: nuevoAsesor.id,
            codigo,
            url: `/registro/${codigo}`,
          },
        });
      }

      return nuevoAsesor;
    });

    return apiSuccess(asesor, 201);
  } catch (err: unknown) {
    return handleError(err);
  }
}
