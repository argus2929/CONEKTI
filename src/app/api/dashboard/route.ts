import { prisma } from "@/lib/prisma";
import { getSession } from "@/lib/auth";
import { apiError, apiSuccess } from "@/lib/api-utils";

// GET /api/dashboard — Estadísticas del dashboard
export async function GET() {
  try {
    const session = await getSession();
    if (!session) return apiError("No autenticado", 401);

    const isAdmin = session.rol === "ADMIN";
    const asesorId = session.asesor?.id;

    // Filtros base
    const ventaWhere = isAdmin ? {} : { asesorId: asesorId! };
    const clienteWhere = isAdmin
      ? {}
      : { ventas: { some: { asesorId: asesorId! } } };
    const comisionWhere = isAdmin ? {} : { asesorId: asesorId! };

    // Conteos simultáneos
    const [
      totalSistemas,
      totalSocios,
      totalAsesores,
      totalClientes,
      totalVentas,
      totalLinks,
      ventas,
      comisiones,
    ] = await Promise.all([
      prisma.sistema.count({ where: { activo: true } }),
      prisma.socioComercial.count({ where: { activo: true } }),
      prisma.asesor.count({ where: { activo: true } }),
      prisma.cliente.count({ where: clienteWhere as any }),
      prisma.venta.count({ where: ventaWhere as any }),
      prisma.linkVenta.count({ where: { activo: true } }),
      prisma.venta.findMany({ where: ventaWhere as any, include: { comision: true } }),
      prisma.comision.findMany({ where: comisionWhere as any }),
    ]);

    const subtotalTotal = ventas.reduce((s, v) => s + v.subtotal, 0);
    const saldoTotal = ventas.reduce((s, v) => s + v.saldoPendiente, 0);
    const comisionTotal = comisiones.reduce((s, c) => s + c.montoComision, 0);
    const comisionPendiente = comisiones
      .filter((c) => c.estado === "PENDIENTE")
      .reduce((s, c) => s + c.montoComision, 0);
    const comisionPagada = comisiones
      .filter((c) => c.estado === "PAGADA")
      .reduce((s, c) => s + c.montoComision, 0);

    // Top sistemas por ventas
    const topSistemas = await prisma.sistema.findMany({
      where: { activo: true },
      include: { _count: { select: { ventas: true } } },
      orderBy: { ventas: { _count: "desc" } },
      take: 5,
    });

    // Top asesores por ventas
    const topAsesores = await prisma.asesor.findMany({
      where: { activo: true },
      include: {
        usuario: { select: { nombre: true } },
        socio: { select: { nombre: true } },
        _count: { select: { ventas: true } },
        ventas: { include: { comision: true } },
      },
      orderBy: { ventas: { _count: "desc" } },
      take: 5,
    });

    return apiSuccess({
      stats: {
        totalSistemas,
        totalSocios,
        totalAsesores: isAdmin ? totalAsesores : 1,
        totalClientes,
        totalVentas,
        totalLinks,
        subtotalTotal,
        saldoTotal,
        comisionTotal,
        comisionPendiente,
        comisionPagada,
      },
      topSistemas: topSistemas.map((s) => ({
        id: s.id,
        nombre: s.nombre,
        totalVentas: s._count.ventas,
      })),
      topAsesores: topAsesores.map((a) => ({
        id: a.id,
        nombre: a.usuario.nombre,
        socio: a.socio.nombre,
        totalVentas: a._count.ventas,
        comisionTotal: a.ventas.reduce((s, v) => s + (v.comision?.montoComision || 0), 0),
      })),
    });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : "Error interno";
    return apiError(message, 500);
  }
}
