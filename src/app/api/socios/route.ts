import { NextRequest } from "next/server";
import { prisma } from "@/lib/prisma";
import { getSession, requireAdmin } from "@/lib/auth";
import { apiError, apiSuccess, parsePagination } from "@/lib/api-utils";

// GET /api/socios — Listar socios comerciales
export async function GET(req: NextRequest) {
  try {
    const session = await getSession();
    if (!session) return apiError("No autenticado", 401);

    const { searchParams } = new URL(req.url);
    const { skip, limit, page } = parsePagination(searchParams);
    const search = searchParams.get("search") || "";

    const where = search
      ? { nombre: { contains: search }, activo: true }
      : { activo: true };

    const [data, total] = await Promise.all([
      prisma.socioComercial.findMany({
        where,
        skip,
        take: limit,
        orderBy: { nombre: "asc" },
        include: {
          _count: { select: { asesores: true } },
        },
      }),
      prisma.socioComercial.count({ where }),
    ]);

    return apiSuccess({ data, total, page, limit, totalPages: Math.ceil(total / limit) });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : "Error interno";
    return apiError(message, 500);
  }
}

// POST /api/socios — Crear socio comercial (solo ADMIN)
export async function POST(req: NextRequest) {
  try {
    const session = await getSession();
    requireAdmin(session);

    const body = await req.json();
    const socio = await prisma.socioComercial.create({
      data: {
        nombre: body.nombre,
        ubicacion: body.ubicacion || null,
        telefono: body.telefono || null,
        email: body.email || null,
      },
    });
    return apiSuccess(socio, 201);
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : "Error interno";
    return apiError(message, 500);
  }
}
