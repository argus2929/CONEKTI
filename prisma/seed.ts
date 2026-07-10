/**
 * CONEKTI — Seed de Datos de Prueba
 *
 * Crea datos iniciales para probar el sistema:
 * - 1 Admin (dueño)
 * - 2 Socios Comerciales (Durango)
 * - 2 Asesores (1 por socio)
 * - 4 Sistemas de software
 * - Comisiones asignadas
 * - Links de venta generados
 * - Clientes y ventas de ejemplo
 *
 * Ejecutar: npm run db:seed
 */

import { PrismaClient } from "@prisma/client";
import bcrypt from "bcryptjs";

const prisma = new PrismaClient();

async function main() {
  console.log("🌱 Iniciando seed de CONEKTI...\n");

  // ─── 1. Crear Admin (dueño) ─────────────────────────────
  const adminPassword = await bcrypt.hash("admin123", 10);
  const admin = await prisma.usuario.upsert({
    where: { email: "admin@conekti.com" },
    update: {},
    create: {
      email: "admin@conekti.com",
      password: adminPassword,
      nombre: "Dueño CONEKTI",
      rol: "ADMIN",
    },
  });
  console.log("✅ Admin creado: admin@conekti.com / admin123");

  // ─── 2. Crear 4 Sistemas ────────────────────────────────
  const sistemasData = [
    { nombre: "SistemaFacturación", descripcion: "Sistema de facturación electrónica CFDI 4.0", version: "v3.2" },
    { nombre: "SistemaInventario", descripcion: "Control de inventarios y almacenes", version: "v2.1" },
    { nombre: "SistemaNómina", descripcion: "Nómina, IMSS, INFONAVIT e impuestos", version: "v4.0" },
    { nombre: "SistemaContabilidad", descripcion: "Contabilidad electrónica y estados financieros", version: "v5.0" },
  ];

  const sistemas: Record<string, string> = {};
  for (const s of sistemasData) {
    const sistema = await prisma.sistema.upsert({
      where: { nombre: s.nombre },
      update: {},
      create: s,
    });
    sistemas[s.nombre] = sistema.id;
  }
  console.log("✅ 4 Sistemas creados:", Object.keys(sistemas).join(", "));

  // ─── 3. Crear 2 Socios Comerciales (Durango) ────────────
  const socio1 = await prisma.socioComercial.upsert({
    where: { id: "socio-durango-1" },
    update: {},
    create: {
      id: "socio-durango-1",
      nombre: "Socio Durango Centro",
      ubicacion: "Durango, Dgo. — Zona Centro",
      telefono: "618-123-4567",
      email: "centro@durango.com",
    },
  });

  const socio2 = await prisma.socioComercial.upsert({
    where: { id: "socio-durango-2" },
    update: {},
    create: {
      id: "socio-durango-2",
      nombre: "Socio Durango Norte",
      ubicacion: "Durango, Dgo. — Zona Norte",
      telefono: "618-765-4321",
      email: "norte@durango.com",
    },
  });
  console.log("✅ 2 Socios creados: Durango Centro, Durango Norte");

  // ─── 4. Crear 2 Asesores ────────────────────────────────
  const asesor1Password = await bcrypt.hash("asesor123", 10);
  const usuario1 = await prisma.usuario.upsert({
    where: { email: "juan@conekti.com" },
    update: {},
    create: {
      email: "juan@conekti.com",
      password: asesor1Password,
      nombre: "Juan Pérez",
      rol: "ASESOR",
    },
  });

  const asesor1 = await prisma.asesor.upsert({
    where: { usuarioId: usuario1.id },
    update: {},
    create: {
      usuarioId: usuario1.id,
      socioId: socio1.id,
      codigoAsesor: "ASESOR-001",
      telefono: "618-111-2233",
    },
  });

  const asesor2Password = await bcrypt.hash("asesor123", 10);
  const usuario2 = await prisma.usuario.upsert({
    where: { email: "maria@conekti.com" },
    update: {},
    create: {
      email: "maria@conekti.com",
      password: asesor2Password,
      nombre: "María García",
      rol: "ASESOR",
    },
  });

  const asesor2 = await prisma.asesor.upsert({
    where: { usuarioId: usuario2.id },
    update: {},
    create: {
      usuarioId: usuario2.id,
      socioId: socio2.id,
      codigoAsesor: "ASESOR-002",
      telefono: "618-444-5566",
    },
  });
  console.log("✅ 2 Asesores creados: juan@conekti.com, maria@conekti.com / asesor123");

  // ─── 5. Asignar sistemas a asesores con comisiones ──────
  const asignaciones = [
    // Juan vende Facturación (10%) e Inventario (8%)
    { asesorId: asesor1.id, sistemaId: sistemas["SistemaFacturación"], pct: 10 },
    { asesorId: asesor1.id, sistemaId: sistemas["SistemaInventario"], pct: 8 },
    // María vende Nómina (12%) y Contabilidad (15%)
    { asesorId: asesor2.id, sistemaId: sistemas["SistemaNómina"], pct: 12 },
    { asesorId: asesor2.id, sistemaId: sistemas["SistemaContabilidad"], pct: 15 },
  ];

  for (const a of asignaciones) {
    await prisma.asesorSistema.upsert({
      where: { asesorId_sistemaId: { asesorId: a.asesorId, sistemaId: a.sistemaId } },
      update: { comisionPorcentaje: a.pct },
      create: {
        asesorId: a.asesorId,
        sistemaId: a.sistemaId,
        comisionPorcentaje: a.pct,
      },
    });
  }
  console.log("✅ Comisiones asignadas: Juan(10%,8%), María(12%,15%)");

  // ─── 6. Generar Links de Venta ──────────────────────────
  for (const a of asignaciones) {
    const asesor = a.asesorId === asesor1.id ? asesor1 : asesor2;
    const codigo = `LNK-${asesor.codigoAsesor}-${a.sistemaId.slice(0, 4)}-${Math.random().toString(36).substring(2, 6).toUpperCase()}`;

    await prisma.linkVenta.upsert({
      where: { sistemaId_asesorId: { sistemaId: a.sistemaId, asesorId: a.asesorId } },
      update: {},
      create: {
        sistemaId: a.sistemaId,
        asesorId: a.asesorId,
        codigo,
        url: `/registro/${codigo}`,
      },
    });
  }
  console.log("✅ Links de venta generados para cada asesor/sistema");

  // ─── 6.5 Usuarios staff con acceso por sistema ──────────
  const operadorPassword = await bcrypt.hash("operador123", 10);
  const operador = await prisma.usuario.upsert({
    where: { email: "operador@conekti.com" },
    update: {},
    create: {
      email: "operador@conekti.com",
      password: operadorPassword,
      nombre: "Laura Operaciones",
      rol: "OPERADOR",
      telefono: "618-777-8899",
    },
  });
  // Laura opera Facturación (escritura) e Inventario (lectura)
  const accesosOperador = [
    { sistemaId: sistemas["SistemaFacturación"], permiso: "ESCRITURA" },
    { sistemaId: sistemas["SistemaInventario"], permiso: "LECTURA" },
  ];
  for (const a of accesosOperador) {
    await prisma.usuarioSistema.upsert({
      where: { usuarioId_sistemaId: { usuarioId: operador.id, sistemaId: a.sistemaId } },
      update: { permiso: a.permiso },
      create: { usuarioId: operador.id, sistemaId: a.sistemaId, permiso: a.permiso },
    });
  }

  const soportePassword = await bcrypt.hash("soporte123", 10);
  const soporte = await prisma.usuario.upsert({
    where: { email: "soporte@conekti.com" },
    update: {},
    create: {
      email: "soporte@conekti.com",
      password: soportePassword,
      nombre: "Carlos Soporte",
      rol: "SOPORTE",
      telefono: "618-333-2211",
    },
  });
  await prisma.usuarioSistema.upsert({
    where: { usuarioId_sistemaId: { usuarioId: soporte.id, sistemaId: sistemas["SistemaNómina"] } },
    update: { permiso: "LECTURA" },
    create: { usuarioId: soporte.id, sistemaId: sistemas["SistemaNómina"], permiso: "LECTURA" },
  });
  console.log("✅ Usuarios staff creados: operador@conekti.com / operador123, soporte@conekti.com / soporte123");

  // ─── 7. Crear Clientes y Ventas de ejemplo (datos marketing) ──
  const clientesVentas = [
    {
      cliente: {
        sistemaId: sistemas["SistemaFacturación"], rfc: "ABC123456XYZ", nombre: "Distribuidora El Sol SA de CV",
        email: "ventas@elsol.com", telefono: "618-200-1001", direccion: "Av. Independencia 450, Durango, Dgo.",
        giro: "Distribución Mayorista", tamanoEmpresa: "Mediana", origen: "Referido",
        etiquetas: "cliente-recurrente, alto-volumen", contactoNombre: "Roberto Campos", contactoPuesto: "Director General",
      },
      venta: {
        asesorId: asesor1.id, subtotal: 15000, saldoPendiente: 5000, total: 15000,
        plan: "Empresarial", planPrecio: 15000,
        fechaActivacion: new Date("2026-03-15"),
        fechaRenovacion: new Date("2027-03-15"),
        estado: "ACTIVA",
      },
    },
    {
      cliente: {
        sistemaId: sistemas["SistemaFacturación"], rfc: "XYZ987654ABC", nombre: "Comercializadora Luna",
        email: "info@luna.com", telefono: "618-200-2002", direccion: "Blvd. Dolores del Río 890, Durango, Dgo.",
        giro: "Comercialización de Alimentos", tamanoEmpresa: "Pequeña", origen: "Web",
        etiquetas: "nuevo-cliente, interesado-en-expansion", contactoNombre: "Luna Martínez", contactoPuesto: "Dueña",
      },
      venta: {
        asesorId: asesor1.id, subtotal: 22000, saldoPendiente: 0, total: 22000,
        plan: "Empresarial", planPrecio: 22000,
        fechaActivacion: new Date("2026-01-10"),
        fechaRenovacion: new Date("2027-01-10"),
        estado: "COMPLETADA",
      },
    },
    {
      cliente: {
        sistemaId: sistemas["SistemaInventario"], rfc: "INV456789MNO", nombre: "Almacenes del Norte",
        email: "contacto@almacenesnorte.com", telefono: "618-300-3003", direccion: "Carr. Panamericana Km 15, Durango, Dgo.",
        giro: "Logística y Almacenaje", tamanoEmpresa: "Grande", origen: "Feria",
        etiquetas: "VIP, contrato-anual, alto-valor", contactoNombre: "Ing. Felipe Torres", contactoPuesto: "Gerente de Operaciones",
      },
      venta: {
        asesorId: asesor1.id, subtotal: 8500, saldoPendiente: 8500, total: 8500,
        plan: "Básico", planPrecio: 8500,
        fechaActivacion: new Date("2026-04-01"),
        fechaRenovacion: new Date("2026-10-01"),
        estado: "ACTIVA",
      },
    },
    {
      cliente: {
        sistemaId: sistemas["SistemaNómina"], rfc: "NOM321654PQR", nombre: "Fábrica Textil Mexicana",
        email: "rrhh@textilmex.com", telefono: "618-400-4004", direccion: "Parque Industrial Lagunero, Nave 12, Gómez Palacio, Dgo.",
        giro: "Manufactura Textil", tamanoEmpresa: "Grande", origen: "Llamada",
        etiquetas: "cliente-estrella, alto-volumen, recurrente", contactoNombre: "Lic. Adriana Reyes", contactoPuesto: "Directora de RH",
      },
      venta: {
        asesorId: asesor2.id, subtotal: 30000, saldoPendiente: 10000, total: 30000,
        plan: "Empresarial", planPrecio: 30000,
        fechaActivacion: new Date("2026-02-20"),
        fechaRenovacion: new Date("2027-02-20"),
        estado: "ACTIVA",
      },
    },
    {
      cliente: {
        sistemaId: sistemas["SistemaContabilidad"], rfc: "CON789012STU", nombre: "Grupo Financiero del Bajío",
        email: "admin@bajiofin.com", telefono: "618-500-5005", direccion: "Torre Empresarial, Piso 8, Durango, Dgo.",
        giro: "Servicios Financieros", tamanoEmpresa: "Mediana", origen: "Referido",
        etiquetas: "VIP, pago-puntual, potencial-crecimiento", contactoNombre: "C.P. Miguel Ángel Soto", contactoPuesto: "Contralor",
      },
      venta: {
        asesorId: asesor2.id, subtotal: 45000, saldoPendiente: 0, total: 45000,
        plan: "Profesional", planPrecio: 45000,
        fechaActivacion: new Date("2025-11-05"),
        fechaRenovacion: new Date("2026-11-05"),
        estado: "COMPLETADA",
      },
    },
    {
      cliente: {
        sistemaId: sistemas["SistemaContabilidad"], rfc: "CON456123VWX", nombre: "Constructora Durango SA",
        email: "obras@constructora.com", telefono: "618-600-6006", direccion: "Fracc. Jardines de Durango 234, Durango, Dgo.",
        giro: "Construcción", tamanoEmpresa: "Mediana", origen: "Redes",
        etiquetas: "nuevo-cliente, seguimiento-requerido", contactoNombre: "Arq. Javier Hernández", contactoPuesto: "Director de Obra",
      },
      venta: {
        asesorId: asesor2.id, subtotal: 18000, saldoPendiente: 6000, total: 18000,
        plan: "Básico", planPrecio: 18000,
        fechaActivacion: new Date("2026-05-10"),
        fechaRenovacion: new Date("2026-11-10"),
        estado: "ACTIVA",
      },
    },
  ];

  for (const cv of clientesVentas) {
    // Crear cliente con datos de marketing
    const cliente = await prisma.cliente.create({
      data: cv.cliente,
    });

    // Crear venta con datos de plan
    const venta = await prisma.venta.create({
      data: {
        clienteId: cliente.id,
        sistemaId: cv.cliente.sistemaId,
        asesorId: cv.venta.asesorId,
        subtotal: cv.venta.subtotal,
        saldoPendiente: cv.venta.saldoPendiente,
        total: cv.venta.total,
        plan: cv.venta.plan,
        planPrecio: cv.venta.planPrecio,
        fechaActivacion: cv.venta.fechaActivacion,
        fechaRenovacion: cv.venta.fechaRenovacion,
        fechaVenta: cv.venta.fechaActivacion || new Date(),
        estado: cv.venta.estado || "ACTIVA",
      },
    });

    // Calcular comisión
    const asesorSistema = await prisma.asesorSistema.findUnique({
      where: {
        asesorId_sistemaId: {
          asesorId: cv.venta.asesorId,
          sistemaId: cv.cliente.sistemaId,
        },
      },
    });

    if (asesorSistema && asesorSistema.comisionPorcentaje > 0) {
      await prisma.comision.create({
        data: {
          ventaId: venta.id,
          asesorId: cv.venta.asesorId,
          porcentaje: asesorSistema.comisionPorcentaje,
          montoComision: (venta.subtotal * asesorSistema.comisionPorcentaje) / 100,
          estado: Math.random() > 0.5 ? "PAGADA" : "PENDIENTE",
          fechaPago: Math.random() > 0.5 ? new Date() : null,
        },
      });
    }
  }
  console.log("✅ 6 Clientes con ventas y comisiones creados");

  // ─── 8. Resumen ─────────────────────────────────────────
  console.log("\n" + "=".repeat(60));
  console.log("🎉 SEED COMPLETADO EXITOSAMENTE");
  console.log("=".repeat(60));
  console.log("\n📋 Credenciales de prueba:");
  console.log("   ADMIN:    admin@conekti.com    / admin123");
  console.log("   OPERADOR: operador@conekti.com / operador123");
  console.log("   SOPORTE:  soporte@conekti.com  / soporte123");
  console.log("   ASESOR:   juan@conekti.com     / asesor123");
  console.log("   ASESOR:   maria@conekti.com    / asesor123");
  console.log("\n🚀 Ejecuta: npm run dev");
  console.log("   Abre: http://localhost:3000\n");
}

main()
  .catch((e) => {
    console.error("❌ Error en seed:", e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
