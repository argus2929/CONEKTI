import { cookies } from "next/headers";
import { apiSuccess, apiError } from "@/lib/api-utils";
import { getSession } from "@/lib/auth";

// GET /api/auth/me — Obtener sesión actual
export async function GET() {
  try {
    const session = await getSession();
    if (!session) return apiError("No autenticado", 401);
    return apiSuccess(session);
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : "Error interno";
    return apiError(message, 500);
  }
}

// DELETE /api/auth/me — Cerrar sesión (logout)
export async function DELETE() {
  const cookieStore = cookies();
  cookieStore.delete("conekti_token");
  return apiSuccess({ message: "Sesión cerrada" });
}
