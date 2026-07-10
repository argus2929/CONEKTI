import { NextRequest } from "next/server";
import { prisma } from "@/lib/prisma";
import { getSession, requireAdmin } from "@/lib/auth";
import { apiError, apiSuccess, parsePagination, handleError, requireFields } from "@/lib/api-utils";

// GET /api/sistemas — Listar todos los sistemas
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
      prisma.sistema.findMany({
        where,
        skip,
        take: limit,
        orderBy: { nombre: "asc" },
        include: {
          _count: { select: { ventas: true, clientes: true } },
        },
      }),
      prisma.sistema.count({ where }),
    ]);

    return apiSuccess({ data, total, page, limit, totalPages: Math.ceil(total / limit) });
  } catch (err: unknown) {
    return handleError(err);
  }
}

// POST /api/sistemas — Crear sistema (solo ADMIN)
export async function POST(req: NextRequest) {
  try {
    const session = await getSession();
    requireAdmin(session);

    const body = await req.json();
    requireFields(body, ["nombre"]);
    const sistema = await prisma.sistema.create({
      data: {
        nombre: body.nombre,
        descripcion: body.descripcion || null,
        version: body.version || null,
      },
    });
    return apiSuccess(sistema, 201);
  } catch (err: unknown) {
    return handleError(err);
  }
}
