/**
 * CONEKTI — Cifrado simétrico para secretos en reposo
 *
 * Usa AES-256-GCM (autenticado) para cifrar datos sensibles antes de
 * guardarlos en la BD, p. ej. las contraseñas de las conexiones a los
 * sistemas externos. La clave se toma de ENCRYPTION_KEY (32 bytes en hex).
 *
 * Formato almacenado:  iv(base64) : authTag(base64) : ciphertext(base64)
 */

import crypto from "crypto";

const ALGO = "aes-256-gcm";
const IV_BYTES = 12;

/** Deriva la clave de 32 bytes desde ENCRYPTION_KEY (hex) o, como
 *  fallback de desarrollo, desde JWT_SECRET (para no romper en local). */
function getKey(): Buffer {
  const raw = process.env.ENCRYPTION_KEY?.trim();
  if (raw && /^[0-9a-fA-F]{64}$/.test(raw)) {
    return Buffer.from(raw, "hex");
  }
  // Fallback de desarrollo — NO usar en producción sin ENCRYPTION_KEY real.
  const secret = process.env.JWT_SECRET || "conekti-dev-encryption-key";
  return crypto.createHash("sha256").update(secret).digest();
}

/** Cifra un texto plano. Devuelve el texto tal cual si viene vacío/nulo. */
export function encrypt(plain: string | null | undefined): string {
  if (plain === null || plain === undefined || plain === "") return plain ?? "";
  const iv = crypto.randomBytes(IV_BYTES);
  const cipher = crypto.createCipheriv(ALGO, getKey(), iv);
  const enc = Buffer.concat([cipher.update(plain, "utf8"), cipher.final()]);
  const tag = cipher.getAuthTag();
  return `${iv.toString("base64")}:${tag.toString("base64")}:${enc.toString("base64")}`;
}

/** Descifra un valor generado por encrypt(). Si el valor no tiene el formato
 *  esperado (p. ej. datos antiguos en texto plano), lo devuelve sin cambios. */
export function decrypt(payload: string | null | undefined): string {
  if (!payload) return payload ?? "";
  const parts = payload.split(":");
  if (parts.length !== 3) return payload; // compat: valor no cifrado
  try {
    const [ivB64, tagB64, dataB64] = parts;
    const decipher = crypto.createDecipheriv(ALGO, getKey(), Buffer.from(ivB64, "base64"));
    decipher.setAuthTag(Buffer.from(tagB64, "base64"));
    const dec = Buffer.concat([
      decipher.update(Buffer.from(dataB64, "base64")),
      decipher.final(),
    ]);
    return dec.toString("utf8");
  } catch {
    // Valor corrupto o clave distinta: devolver el original para no tumbar el flujo.
    return payload;
  }
}

/** ¿El valor ya está cifrado con nuestro formato? (útil para migraciones) */
export function isEncrypted(value: string | null | undefined): boolean {
  return !!value && value.split(":").length === 3;
}
