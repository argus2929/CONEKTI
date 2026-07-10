import { NextResponse } from "next/server";

/** Error de API con código HTTP asociado (401, 403, 404, 409, 422...). */
export class HttpError extends Error {
  status: number;
  constructor(message: string, status: number = 400) {
    super(message);
    this.name = "HttpError";
    this.status = status;
  }
}

export function apiError(message: string, status: number = 400) {
  return NextResponse.json({ error: message }, { status });
}

export function apiSuccess(data: unknown, status: number = 200) {
  return NextResponse.json(data, { status });
}

/**
 * Convierte cualquier excepción en una respuesta JSON con el status correcto.
 * - HttpError  -> respeta su status (p. ej. 403 de requireAdmin)
 * - Prisma P2002 (único duplicado) -> 409 con mensaje claro
 * - Resto       -> 500
 */
export function handleError(err: unknown) {
  if (err instanceof HttpError) {
    return apiError(err.message, err.status);
  }
  // Violación de restricción única de Prisma
  if (typeof err === "object" && err !== null && "code" in err) {
    const code = (err as { code?: string }).code;
    if (code === "P2002") return apiError("Ya existe un registro con ese valor único", 409);
    if (code === "P2025") return apiError("Registro no encontrado", 404);
  }
  const message = err instanceof Error ? err.message : "Error interno";
  return apiError(message, 500);
}

/** Valida que los campos indicados existan y no estén vacíos. Lanza HttpError 422. */
export function requireFields(body: Record<string, unknown>, fields: string[]) {
  const faltantes = fields.filter((f) => {
    const v = body[f];
    return v === undefined || v === null || (typeof v === "string" && v.trim() === "");
  });
  if (faltantes.length > 0) {
    throw new HttpError(`Campos requeridos: ${faltantes.join(", ")}`, 422);
  }
}

export function parsePagination(searchParams: URLSearchParams) {
  const page = Math.max(1, parseInt(searchParams.get("page") || "1"));
  const limit = Math.min(100, Math.max(1, parseInt(searchParams.get("limit") || "25")));
  return { page, limit, skip: (page - 1) * limit };
}
