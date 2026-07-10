import { NextRequest } from "next/server";
import { prisma } from "@/lib/prisma";
import { getSession } from "@/lib/auth";
import { apiError, apiSuccess, parsePagination } from "@/lib/api-utils";

// GET /api/clientes — Listar clientes con búsqueda avanzada
export async function GET(req: NextRequest) {
  try {
    const session = await getSession();
    if (!session) return apiError("No autenticado", 401);

    const { searchParams } = new URL(req.url);
    const { skip, limit, page } = parsePagination(searchParams);

    // Filtros avanzados
    const search = searchParams.get("search") || "";
    const rfc = searchParams.get("rfc") || "";
    const sistemaId = searchParams.get("sistemaId") || "";
    const socioId = searchParams.get("socioId") || "";
    const fechaDesde = searchParams.get("fechaDesde") || "";
    const fechaHasta = searchParams.get("fechaHasta") || "";

    const where: Record<string, unknown> = {};

    // Si es ASESOR, solo ve clientes de sus ventas
    if (session.rol === "ASESOR" && session.asesor) {
      where.ventas = { some: { asesorId: session.asesor.id } };
    }

    if (search) {
      where.OR = [
        { nombre: { contains: search } },
        { rfc: { contains: search } },
        { email: { contains: search } },
      ];
    }
    if (rfc) where.rfc = { contains: rfc };
    if (sistemaId) where.sistemaId = sistemaId;

    // Filtro por ventas (socio, fecha)
    if (socioId || fechaDesde || fechaHasta) {
      const ventaFilter: Record<string, unknown> = {};
      if (socioId) {
        ventaFilter.asesor = { socioId };
      }
      if (fechaDesde || fechaHasta) {
        ventaFilter.fechaVenta = {};
        if (fechaDesde) (ventaFilter.fechaVenta as Record<string, unknown>).gte = new Date(fechaDesde);
        if (fechaHasta) (ventaFilter.fechaVenta as Record<string, unknown>).lte = new Date(fechaHasta);
      }
      where.ventas = { some: ventaFilter };
    }

    const [data, total] = await Promise.all([
      prisma.cliente.findMany({
        where: where as any,
        skip,
        take: limit,
        orderBy: { creadoEn: "desc" },
        include: {
          sistema: { select: { id: true, nombre: true } },
          ventas: {
            include: {
              asesor: {
                include: {
                  socio: { select: { id: true, nombre: true, ubicacion: true } },
                  usuario: { select: { nombre: true } },
                },
              },
              comision: true,
            },
          },
        },
      }),
      prisma.cliente.count({ where: where as any }),
    ]);

    // Calcular resumen financiero
    const resumen = {
      totalClientes: total,
      totalVentas: 0,
      subtotalTotal: 0,
      saldoPendienteTotal: 0,
    };

    const allVentas = data.flatMap((c) => c.ventas);
    resumen.totalVentas = allVentas.length;
    resumen.subtotalTotal = allVentas.reduce((sum, v) => sum + v.subtotal, 0);
    resumen.saldoPendienteTotal = allVentas.reduce((sum, v) => sum + v.saldoPendiente, 0);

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

// POST /api/clientes — Registrar cliente (desde link de venta o manual)
export async function POST(req: NextRequest) {
  try {
    const session = await getSession();
    if (!session) return apiError("No autenticado", 401);

    const body = await req.json();

    // Crear o encontrar cliente
    let cliente = body.externoId
      ? await prisma.cliente.findFirst({
          where: { sistemaId: body.sistemaId, externoId: body.externoId },
        })
      : null;

    if (!cliente) {
      cliente = await prisma.cliente.create({
        data: {
          sistemaId: body.sistemaId,
          rfc: body.rfc || null,
          nombre: body.nombre,
          email: body.email || null,
          telefono: body.telefono || null,
          direccion: body.direccion || null,
          externoId: body.externoId || null,
          // Campos marketing
          giro: body.giro || null,
          tamanoEmpresa: body.tamanoEmpresa || null,
          origen: body.origen || null,
          etiquetas: body.etiquetas || null,
          contactoNombre: body.contactoNombre || null,
          contactoPuesto: body.contactoPuesto || null,
        },
      });
    }

    // Registrar venta
    const asesorId = session.asesor?.id || body.asesorId;
    if (!asesorId) return apiError("Se requiere asesorId", 400);

    // Obtener % de comisión del asesor para este sistema
    const asesorSistema = await prisma.asesorSistema.findUnique({
      where: { asesorId_sistemaId: { asesorId, sistemaId: body.sistemaId } },
    });

    const comisionPct = asesorSistema?.comisionPorcentaje || 0;

    const venta = await prisma.venta.create({
      data: {
        clienteId: cliente.id,
        sistemaId: body.sistemaId,
        asesorId,
        linkVentaId: body.linkVentaId || null,
        subtotal: body.subtotal || 0,
        saldoPendiente: body.saldoPendiente ?? body.total ?? 0,
        total: body.total || body.subtotal || 0,
        moneda: body.moneda || "MXN",
        plan: body.plan || null,
        planPrecio: body.planPrecio || null,
        fechaActivacion: body.fechaActivacion ? new Date(body.fechaActivacion) : new Date(),
        fechaRenovacion: body.fechaRenovacion ? new Date(body.fechaRenovacion) : null,
        estado: body.estado || "ACTIVA",
        fechaVenta: body.fechaVenta ? new Date(body.fechaVenta) : new Date(),
        notas: body.notas || null,
      },
    });

    // Calcular comisión
    if (comisionPct > 0 && venta.subtotal > 0) {
      await prisma.comision.create({
        data: {
          ventaId: venta.id,
          asesorId,
          porcentaje: comisionPct,
          montoComision: (venta.subtotal * comisionPct) / 100,
        },
      });
    }

    return apiSuccess({ cliente, venta }, 201);
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : "Error interno";
    return apiError(message, 500);
  }
}
