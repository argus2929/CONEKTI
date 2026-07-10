import { NextRequest } from "next/server";
import { prisma } from "@/lib/prisma";
import { getSession, requireAdmin } from "@/lib/auth";
import { apiSuccess, handleError, requireFields } from "@/lib/api-utils";
import { encrypt } from "@/lib/crypto";

// GET /api/conexiones — Listar conexiones a sistemas externos
export async function GET() {
  try {
    const session = await getSession();
    requireAdmin(session);

    const conexiones = await prisma.conexionSistema.findMany({
      include: {
        sistema: { select: { id: true, nombre: true } },
        _count: { select: { syncLogs: true } },
      },
      orderBy: { creadoEn: "desc" },
    });

    // No exponer contraseñas (aunque estén cifradas) en la respuesta.
    const safeData = conexiones.map(({ contrasena, ...rest }) => rest);

    return apiSuccess(safeData);
  } catch (err: unknown) {
    return handleError(err);
  }
}

// POST /api/conexiones — Registrar nueva conexión a sistema externo
export async function POST(req: NextRequest) {
  try {
    const session = await getSession();
    requireAdmin(session);

    const body = await req.json();
    requireFields(body, ["sistemaId", "nombre", "tipo", "host", "baseDatos", "usuario", "contrasena"]);

    const conexion = await prisma.conexionSistema.create({
      data: {
        sistemaId: body.sistemaId,
        nombre: body.nombre,
        tipo: body.tipo, // MYSQL | POSTGRES | SQLSERVER | API_REST
        host: body.host,
        puerto: body.puerto || 3306,
        baseDatos: body.baseDatos,
        usuario: body.usuario,
        contrasena: encrypt(body.contrasena), // 🔐 cifrado en reposo
        ssl: body.ssl || false,
      },
    });

    const { contrasena, ...safeData } = conexion;
    return apiSuccess(safeData, 201);
  } catch (err: unknown) {
    return handleError(err);
  }
}
