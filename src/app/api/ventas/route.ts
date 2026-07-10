import { NextRequest } from "next/server";
import { prisma } from "@/lib/prisma";
import { getSession } from "@/lib/auth";
import { apiError, apiSuccess, parsePagination } from "@/lib/api-utils";

// GET /api/ventas — Listar ventas con filtros
export async function GET(req: NextRequest) {
  try {
    const session = await getSession();
    if (!session) return apiError("No autenticado", 401);

    const { searchParams } = new URL(req.url);
    const { skip, limit, page } = parsePagination(searchParams);

    const sistemaId = searchParams.get("sistemaId") || "";
    const asesorId = searchParams.get("asesorId") || "";
    const socioId = searchParams.get("socioId") || "";
    const estado = searchParams.get("estado") || "";
    const fechaDesde = searchParams.get("fechaDesde") || "";
    const fechaHasta = searchParams.get("fechaHasta") || "";

    const where: Record<string, unknown> = {};

    // ASESOR solo ve sus ventas
    if (session.rol === "ASESOR" && session.asesor) {
      where.asesorId = session.asesor.id;
    }
    if (asesorId && session.rol === "ADMIN") where.asesorId = asesorId;
    if (sistemaId) where.sistemaId = sistemaId;
    if (estado) where.estado = estado;
    if (socioId) {
      where.asesor = { socioId };
    }
    if (fechaDesde || fechaHasta) {
      where.fechaVenta = {};
      if (fechaDesde) (where.fechaVenta as Record<string, unknown>).gte = new Date(fechaDesde);
      if (fechaHasta) (where.fechaVenta as Record<string, unknown>).lte = new Date(fechaHasta);
    }

    const [data, total] = await Promise.all([
      prisma.venta.findMany({
        where: where as any,
        skip,
        take: limit,
        orderBy: { fechaVenta: "desc" },
        include: {
          cliente: { select: { id: true, nombre: true, rfc: true, email: true } },
          sistema: { select: { id: true, nombre: true } },
          asesor: {
            include: {
              usuario: { select: { nombre: true } },
              socio: { select: { id: true, nombre: true, ubicacion: true } },
            },
          },
          comision: true,
        },
      }),
      prisma.venta.count({ where: where as any }),
    ]);

    // Resumen
    const resumen = {
      totalVentas: total,
      subtotalTotal: 0,
      saldoPendienteTotal: 0,
      comisionTotal: 0,
    };

    const allData = await prisma.venta.findMany({
      where: where as any,
      include: { comision: true },
    });
    resumen.subtotalTotal = allData.reduce((s, v) => s + v.subtotal, 0);
    resumen.saldoPendienteTotal = allData.reduce((s, v) => s + v.saldoPendiente, 0);
    resumen.comisionTotal = allData.reduce((s, v) => s + (v.comision?.montoComision || 0), 0);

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
