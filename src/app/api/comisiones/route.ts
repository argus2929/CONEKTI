import { NextRequest } from "next/server";
import { prisma } from "@/lib/prisma";
import { getSession } from "@/lib/auth";
import { apiError, apiSuccess, parsePagination } from "@/lib/api-utils";

// GET /api/comisiones — Listar comisiones
export async function GET(req: NextRequest) {
  try {
    const session = await getSession();
    if (!session) return apiError("No autenticado", 401);

    const { searchParams } = new URL(req.url);
    const { skip, limit, page } = parsePagination(searchParams);

    const estado = searchParams.get("estado") || "";
    const asesorId = searchParams.get("asesorId") || "";
    const fechaDesde = searchParams.get("fechaDesde") || "";
    const fechaHasta = searchParams.get("fechaHasta") || "";

    const where: Record<string, unknown> = {};

    // ASESOR solo ve sus comisiones
    if (session.rol === "ASESOR" && session.asesor) {
      where.asesorId = session.asesor.id;
    }
    if (asesorId && session.rol === "ADMIN") where.asesorId = asesorId;
    if (estado) where.estado = estado;
    if (fechaDesde || fechaHasta) {
      where.fechaCalculo = {};
      if (fechaDesde) (where.fechaCalculo as Record<string, unknown>).gte = new Date(fechaDesde);
      if (fechaHasta) (where.fechaCalculo as Record<string, unknown>).lte = new Date(fechaHasta);
    }

    const [data, total] = await Promise.all([
      prisma.comision.findMany({
        where: where as any,
        skip,
        take: limit,
        orderBy: { fechaCalculo: "desc" },
        include: {
          venta: {
            include: {
              cliente: { select: { id: true, nombre: true, rfc: true } },
              sistema: { select: { id: true, nombre: true } },
              asesor: {
                include: {
                  usuario: { select: { nombre: true } },
                  socio: { select: { nombre: true, ubicacion: true } },
                },
              },
            },
          },
        },
      }),
      prisma.comision.count({ where: where as any }),
    ]);

    // Resumen de comisiones
    const allComisiones = await prisma.comision.findMany({ where: where as any });
    const resumen = {
      totalComisiones: total,
      montoTotal: allComisiones.reduce((s, c) => s + c.montoComision, 0),
      pendientes: allComisiones.filter((c) => c.estado === "PENDIENTE").length,
      pagadas: allComisiones.filter((c) => c.estado === "PAGADA").length,
      montoPendiente: allComisiones
        .filter((c) => c.estado === "PENDIENTE")
        .reduce((s, c) => s + c.montoComision, 0),
      montoPagado: allComisiones
        .filter((c) => c.estado === "PAGADA")
        .reduce((s, c) => s + c.montoComision, 0),
    };

    return apiSuccess({
      data,
      total,
      page,
      limit,
      totalPages: Math.ceil(total / limit),
      resumen,
    });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : "Error interno";
    return apiError(message, 500);
  }
}

// PATCH /api/comisiones — Actualizar estado de comisión (pagar/cancelar)
export async function PATCH(req: NextRequest) {
  try {
    const session = await getSession();
    if (!session) return apiError("No autenticado", 401);
    if (session.rol !== "ADMIN") return apiError("Solo ADMIN puede modificar comisiones", 403);

    const body = await req.json();
    const { id, estado } = body;

    const updateData: Record<string, unknown> = { estado };
    if (estado === "PAGADA") {
      updateData.fechaPago = new Date();
    }

    const comision = await prisma.comision.update({
      where: { id },
      data: updateData,
    });

    return apiSuccess(comision);
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : "Error interno";
    return apiError(message, 500);
  }
}
