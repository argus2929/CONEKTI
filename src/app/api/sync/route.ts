import { NextRequest } from "next/server";
import { prisma } from "@/lib/prisma";
import { getSession, requireAdmin } from "@/lib/auth";
import { apiSuccess, handleError, HttpError } from "@/lib/api-utils";
import { decrypt } from "@/lib/crypto";
import { ejecutarSync, type ConexionConfig } from "@/lib/conectores";

// POST /api/sync — Sincronizar datos desde un sistema externo
export async function POST(req: NextRequest) {
  try {
    const session = await getSession();
    requireAdmin(session);

    const { conexionId } = await req.json();
    if (!conexionId) throw new HttpError("conexionId es requerido", 422);

    const conexion = await prisma.conexionSistema.findUnique({
      where: { id: conexionId },
    });
    if (!conexion) throw new HttpError("Conexión no encontrada", 404);

    // Registrar inicio del sync
    const syncLog = await prisma.syncLog.create({
      data: { conexionId, estado: "EXITOSO", iniciadoEn: new Date() },
    });

    // Construir config con la contraseña descifrada y delegar al conector correcto.
    const config: ConexionConfig = {
      id: conexion.id,
      tipo: conexion.tipo as ConexionConfig["tipo"],
      host: conexion.host,
      puerto: conexion.puerto,
      baseDatos: conexion.baseDatos,
      usuario: conexion.usuario,
      contrasena: decrypt(conexion.contrasena), // 🔓 solo en memoria, para conectar
      ssl: conexion.ssl,
      sistemaId: conexion.sistemaId,
    };

    const result = await ejecutarSync(config);

    // Marcar última sincronización
    await prisma.conexionSistema.update({
      where: { id: conexionId },
      data: { ultimaSync: new Date() },
    });

    // Estado final del log
    const estado =
      result.errores.length > 0 ? (result.nuevos > 0 ? "PARCIAL" : "FALLIDO") : "EXITOSO";

    await prisma.syncLog.update({
      where: { id: syncLog.id },
      data: {
        registrosNuevos: result.nuevos,
        registrosActualizados: result.actualizados,
        errores: result.errores.join("; ") || null,
        estado,
        finalizadoEn: new Date(),
      },
    });

    return apiSuccess({
      syncLogId: syncLog.id,
      nuevos: result.nuevos,
      actualizados: result.actualizados,
      errores: result.errores,
      estado,
    });
  } catch (err: unknown) {
    return handleError(err);
  }
}
