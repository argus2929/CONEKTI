import { NextRequest } from "next/server";
import { prisma } from "@/lib/prisma";
import { getSession, requireAdmin } from "@/lib/auth";
import { apiError, apiSuccess } from "@/lib/api-utils";

// GET /api/links — Listar links de venta
export async function GET(req: NextRequest) {
  try {
    const session = await getSession();
    if (!session) return apiError("No autenticado", 401);

    const { searchParams } = new URL(req.url);
    const sistemaId = searchParams.get("sistemaId") || "";
    const asesorId = searchParams.get("asesorId") || "";

    const where: Record<string, unknown> = { activo: true };

    // ASESOR solo ve sus links
    if (session.rol === "ASESOR" && session.asesor) {
      where.asesorId = session.asesor.id;
    }
    if (asesorId && session.rol === "ADMIN") where.asesorId = asesorId;
    if (sistemaId) where.sistemaId = sistemaId;

    const links = await prisma.linkVenta.findMany({
      where: where as any,
      orderBy: { creadoEn: "desc" },
      include: {
        sistema: { select: { id: true, nombre: true } },
      },
    });

    return apiSuccess(links);
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : "Error interno";
    return apiError(message, 500);
  }
}

// POST /api/links — Generar link de venta (solo ADMIN)
export async function POST(req: NextRequest) {
  try {
    const session = await getSession();
    requireAdmin(session);

    const body = await req.json();
    const { sistemaId, asesorId } = body;

    // Verificar que no exista ya
    const existente = await prisma.linkVenta.findUnique({
      where: { sistemaId_asesorId: { sistemaId, asesorId } },
    });
    if (existente) return apiError("Ya existe un link para este asesor y sistema");

    // Obtener código del asesor
    const asesor = await prisma.asesor.findUnique({ where: { id: asesorId } });
    if (!asesor) return apiError("Asesor no encontrado", 404);

    const codigo = `LNK-${asesor.codigoAsesor}-${sistemaId.slice(0, 4)}-${Math.random().toString(36).substring(2, 6).toUpperCase()}`;

    const link = await prisma.linkVenta.create({
      data: {
        sistemaId,
        asesorId,
        codigo,
        url: `/registro/${codigo}`,
      },
    });

    return apiSuccess(link, 201);
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : "Error interno";
    return apiError(message, 500);
  }
}
