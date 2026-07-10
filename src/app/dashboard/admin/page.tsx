"use client";

import { useState, useEffect, useCallback } from "react";
import { useRouter } from "next/navigation";
import toast from "react-hot-toast";
import SidebarLayout, { type NavItem } from "@/components/SidebarLayout";

// ─── Tipos ────────────────────────────────────────────────
interface Stats {
  totalSistemas: number; totalSocios: number; totalAsesores: number;
  totalClientes: number; totalVentas: number; totalLinks: number;
  subtotalTotal: number; saldoTotal: number; comisionTotal: number;
  comisionPendiente: number; comisionPagada: number;
}

const fmt = (n: number) =>
  new Intl.NumberFormat("es-MX", { style: "currency", currency: "MXN" }).format(n);

const navItems: NavItem[] = [
  { key: "dashboard", label: "Dashboard" },
  { key: "sistemas", label: "Sistemas" },
  { key: "socios", label: "Socios Comerciales" },
  { key: "asesores", label: "Asesores" },
  { key: "usuarios", label: "Usuarios" },
  { key: "clientes", label: "Clientes" },
  { key: "ventas", label: "Ventas" },
  { key: "comisiones", label: "Comisiones" },
  { key: "conexiones", label: "Conexiones" },
];

// Roles que pueden entrar al panel administrativo.
const STAFF_ROLES = ["ADMIN", "OPERADOR", "SOPORTE", "SOLO_LECTURA"];
// Pestañas sensibles reservadas a ADMIN.
const ADMIN_ONLY_TABS = ["usuarios", "conexiones", "asesores"];

const ROL_BADGE: Record<string, string> = {
  ADMIN: "bg-red-100 text-red-700",
  OPERADOR: "bg-blue-100 text-blue-700",
  SOPORTE: "bg-amber-100 text-amber-700",
  SOLO_LECTURA: "bg-gray-100 text-gray-600",
  ASESOR: "bg-green-100 text-green-700",
};

// ═══════════════════════════════════════════════════════════
export default function AdminDashboard() {
  const router = useRouter();
  const [session, setSession] = useState<any>(null);
  const [stats, setStats] = useState<Stats | null>(null);
  const [tab, setTab] = useState("dashboard");
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetch("/api/auth/me")
      .then((r) => r.json())
      .then((d) => { if (d.error || !STAFF_ROLES.includes(d.rol)) router.push("/"); else setSession(d); })
      .catch(() => router.push("/"));
  }, [router]);

  const isAdmin = session?.rol === "ADMIN";
  const visibleNav = navItems.filter((n) => isAdmin || !ADMIN_ONLY_TABS.includes(n.key));

  const loadStats = useCallback(async () => {
    try { const r = await fetch("/api/dashboard"); const d = await r.json(); if (d.stats) setStats(d.stats); }
    catch { /* */ } finally { setLoading(false); }
  }, []);
  useEffect(() => { if (session) loadStats(); }, [session, loadStats]);

  const logout = async () => { await fetch("/api/auth/me", { method: "DELETE" }); router.push("/"); };

  if (loading) return <div className="min-h-screen flex items-center justify-center bg-gray-50"><div className="animate-spin h-10 w-10 border-4 border-primary-600 border-t-transparent rounded-full" /></div>;
  if (!session) return null;

  return (
    <SidebarLayout session={session} navItems={visibleNav} activeTab={tab} onTabChange={setTab} onLogout={logout}>
      {tab === "dashboard" && <DashboardTab stats={stats} />}
      {tab === "sistemas" && <SistemasTab />}
      {tab === "socios" && <SociosTab />}
      {tab === "asesores" && isAdmin && <AsesoresTab />}
      {tab === "usuarios" && isAdmin && <UsuariosTab />}
      {tab === "clientes" && <ClientesTab />}
      {tab === "ventas" && <VentasTab />}
      {tab === "comisiones" && <ComisionesTab />}
      {tab === "conexiones" && isAdmin && <ConexionesTab />}
    </SidebarLayout>
  );
}

// ═══════ DASHBOARD ════════════════════════════════════════
function DashboardTab({ stats }: { stats: Stats | null }) {
  if (!stats) return <p className="text-gray-500">Cargando estadisticas...</p>;
  const cards = [
    { l: "Sistemas Activos", v: stats.totalSistemas, c: "text-blue-600", b: "bg-blue-50" },
    { l: "Socios Comerciales", v: stats.totalSocios, c: "text-purple-600", b: "bg-purple-50" },
    { l: "Asesores", v: stats.totalAsesores, c: "text-indigo-600", b: "bg-indigo-50" },
    { l: "Clientes Totales", v: stats.totalClientes, c: "text-green-600", b: "bg-green-50" },
    { l: "Ventas Registradas", v: stats.totalVentas, c: "text-orange-600", b: "bg-orange-50" },
    { l: "Links de Venta", v: stats.totalLinks, c: "text-teal-600", b: "bg-teal-50" },
  ];
  const money = [
    { l: "Subtotal Ventas", v: fmt(stats.subtotalTotal), c: "text-emerald-600" },
    { l: "Saldo Pendiente", v: fmt(stats.saldoTotal), c: "text-red-600" },
    { l: "Comisiones Totales", v: fmt(stats.comisionTotal), c: "text-amber-600" },
    { l: "Comisiones Pendientes", v: fmt(stats.comisionPendiente), c: "text-orange-600" },
    { l: "Comisiones Pagadas", v: fmt(stats.comisionPagada), c: "text-green-600" },
  ];
  return (
    <div className="space-y-6">
      <h2 className="text-xl font-bold text-gray-800">Dashboard General</h2>
      <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-4">
        {cards.map(c => <div key={c.l} className={`stat-card ${c.b}`}><p className="text-xs text-gray-500 font-medium">{c.l}</p><p className={`text-2xl font-bold ${c.c}`}>{c.v}</p></div>)}
      </div>
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4">
        {money.map(c => <div key={c.l} className="stat-card"><p className="text-xs text-gray-500 font-medium">{c.l}</p><p className={`text-lg font-bold ${c.c}`}>{c.v}</p></div>)}
      </div>
    </div>
  );
}

// ═══════ SISTEMAS ═════════════════════════════════════════
function SistemasTab() {
  const [data, setData] = useState<any[]>([]);
  const [show, setShow] = useState(false);
  const [f, setF] = useState({ nombre: "", descripcion: "", version: "" });
  const load = useCallback(async () => { const r = await fetch("/api/sistemas"); const d = await r.json(); if (d.data) setData(d.data); }, []);
  useEffect(() => { load(); }, [load]);
  const create = async (e: React.FormEvent) => { e.preventDefault(); await fetch("/api/sistemas", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(f) }); toast.success("Sistema creado"); setShow(false); setF({ nombre: "", descripcion: "", version: "" }); load(); };
  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between"><h2 className="text-xl font-bold text-gray-800">Sistemas</h2><button onClick={() => setShow(!show)} className="btn-primary text-sm">+ Nuevo Sistema</button></div>
      {show && (
        <form onSubmit={create} className="card space-y-3">
          <input className="input-field" placeholder="Nombre del sistema" value={f.nombre} onChange={e => setF({ ...f, nombre: e.target.value })} required />
          <input className="input-field" placeholder="Descripcion" value={f.descripcion} onChange={e => setF({ ...f, descripcion: e.target.value })} />
          <input className="input-field" placeholder="Version" value={f.version} onChange={e => setF({ ...f, version: e.target.value })} />
          <div className="flex gap-2"><button type="submit" className="btn-primary text-sm">Guardar</button><button type="button" onClick={() => setShow(false)} className="btn-secondary text-sm">Cancelar</button></div>
        </form>
      )}
      <div className="card overflow-x-auto"><table className="w-full"><thead><tr><th className="table-header">Nombre</th><th className="table-header">Descripcion</th><th className="table-header">Version</th><th className="table-header">Clientes</th><th className="table-header">Ventas</th></tr></thead><tbody className="divide-y divide-gray-100">{data.map((s: any) => <tr key={s.id} className="hover:bg-gray-50"><td data-label="Nombre" className="table-cell font-medium">{s.nombre}</td><td data-label="Descripci\u00f3n" className="table-cell text-gray-500">{s.descripcion || "\u2014"}</td><td data-label="Versi\u00f3n" className="table-cell">{s.version || "\u2014"}</td><td data-label="Clientes" className="table-cell">{s._count?.clientes || 0}</td><td data-label="Ventas" className="table-cell">{s._count?.ventas || 0}</td></tr>)}</tbody></table></div>
    </div>
  );
}

// ═══════ SOCIOS ═══════════════════════════════════════════
function SociosTab() {
  const [data, setData] = useState<any[]>([]);
  const [show, setShow] = useState(false);
  const [f, setF] = useState({ nombre: "", ubicacion: "", telefono: "", email: "" });
  const load = useCallback(async () => { const r = await fetch("/api/socios"); const d = await r.json(); if (d.data) setData(d.data); }, []);
  useEffect(() => { load(); }, [load]);
  const create = async (e: React.FormEvent) => { e.preventDefault(); await fetch("/api/socios", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(f) }); toast.success("Socio creado"); setShow(false); setF({ nombre: "", ubicacion: "", telefono: "", email: "" }); load(); };
  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between"><h2 className="text-xl font-bold text-gray-800">Socios Comerciales</h2><button onClick={() => setShow(!show)} className="btn-primary text-sm">+ Nuevo Socio</button></div>
      {show && (
        <form onSubmit={create} className="card space-y-3">
          <input className="input-field" placeholder="Nombre del socio" value={f.nombre} onChange={e => setF({ ...f, nombre: e.target.value })} required />
          <input className="input-field" placeholder="Ubicacion (ej. Durango)" value={f.ubicacion} onChange={e => setF({ ...f, ubicacion: e.target.value })} />
          <input className="input-field" placeholder="Telefono" value={f.telefono} onChange={e => setF({ ...f, telefono: e.target.value })} />
          <input className="input-field" placeholder="Email" value={f.email} onChange={e => setF({ ...f, email: e.target.value })} />
          <div className="flex gap-2"><button type="submit" className="btn-primary text-sm">Guardar</button><button type="button" onClick={() => setShow(false)} className="btn-secondary text-sm">Cancelar</button></div>
        </form>
      )}
      <div className="card overflow-x-auto"><table className="w-full"><thead><tr><th className="table-header">Nombre</th><th className="table-header">Ubicacion</th><th className="table-header">Telefono</th><th className="table-header">Email</th><th className="table-header">Asesores</th></tr></thead><tbody className="divide-y divide-gray-100">{data.map((s: any) => <tr key={s.id} className="hover:bg-gray-50"><td data-label="Nombre" className="table-cell font-medium">{s.nombre}</td><td data-label="Ubicaci\u00f3n" className="table-cell">{s.ubicacion || "\u2014"}</td><td data-label="Tel\u00e9fono" className="table-cell">{s.telefono || "\u2014"}</td><td data-label="Email" className="table-cell">{s.email || "\u2014"}</td><td data-label="Asesores" className="table-cell">{s._count?.asesores || 0}</td></tr>)}</tbody></table></div>
    </div>
  );
}

// ═══════ ASESORES ═════════════════════════════════════════
function AsesoresTab() {
  const [data, setData] = useState<any[]>([]);
  const [sistemas, setSistemas] = useState<any[]>([]);
  const [socios, setSocios] = useState<any[]>([]);
  const [show, setShow] = useState(false);
  const [f, setF] = useState({ nombre: "", email: "", password: "", codigoAsesor: "", socioId: "", telefono: "", sistemas: [] as { sistemaId: string; comisionPorcentaje: number }[] });
  const load = useCallback(async () => { const [a, b, c] = await Promise.all([fetch("/api/asesores"), fetch("/api/sistemas"), fetch("/api/socios")]); const [da, db, dc] = await Promise.all([a.json(), b.json(), c.json()]); if (da.data) setData(da.data); if (db.data) setSistemas(db.data); if (dc.data) setSocios(dc.data); }, []);
  useEffect(() => { load(); }, [load]);
  const toggle = (id: string) => setF(p => { const ex = p.sistemas.find(s => s.sistemaId === id); return ex ? { ...p, sistemas: p.sistemas.filter(s => s.sistemaId !== id) } : { ...p, sistemas: [...p.sistemas, { sistemaId: id, comisionPorcentaje: 10 }] }; });
  const updPct = (id: string, v: number) => setF(p => ({ ...p, sistemas: p.sistemas.map(s => s.sistemaId === id ? { ...s, comisionPorcentaje: v } : s) }));
  const create = async (e: React.FormEvent) => { e.preventDefault(); const r = await fetch("/api/asesores", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(f) }); if (r.ok) { toast.success("Asesor creado con link de venta"); setShow(false); setF({ nombre: "", email: "", password: "", codigoAsesor: "", socioId: "", telefono: "", sistemas: [] }); load(); } };
  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between"><h2 className="text-xl font-bold text-gray-800">Asesores</h2><button onClick={() => setShow(!show)} className="btn-primary text-sm">+ Nuevo Asesor</button></div>
      {show && (
        <form onSubmit={create} className="card space-y-3">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            <input className="input-field" placeholder="Nombre completo" value={f.nombre} onChange={e => setF({ ...f, nombre: e.target.value })} required />
            <input className="input-field" type="email" placeholder="Email" value={f.email} onChange={e => setF({ ...f, email: e.target.value })} required />
            <input className="input-field" placeholder="Codigo asesor (ej. ASESOR-001)" value={f.codigoAsesor} onChange={e => setF({ ...f, codigoAsesor: e.target.value })} required />
            <input className="input-field" type="password" placeholder="Contrasena" value={f.password} onChange={e => setF({ ...f, password: e.target.value })} />
            <select className="input-field" value={f.socioId} onChange={e => setF({ ...f, socioId: e.target.value })} required><option value="">Seleccionar socio...</option>{socios.map(s => <option key={s.id} value={s.id}>{s.nombre} \u2014 {s.ubicacion}</option>)}</select>
            <input className="input-field" placeholder="Telefono" value={f.telefono} onChange={e => setF({ ...f, telefono: e.target.value })} />
          </div>
          <div><p className="text-sm font-medium text-gray-600 mb-2">Sistemas que vende y % comision:</p>
            <div className="space-y-2">{sistemas.map(sis => { const sel = f.sistemas.find(s => s.sistemaId === sis.id); return (<div key={sis.id} className="flex items-center gap-3 p-2 border rounded-lg"><input type="checkbox" checked={!!sel} onChange={() => toggle(sis.id)} className="w-4 h-4" /><span className="flex-1 text-sm">{sis.nombre}</span>{sel && <div className="flex items-center gap-2"><input type="number" className="input-field w-20 text-sm py-1" placeholder="%" value={sel.comisionPorcentaje} onChange={e => updPct(sis.id, parseFloat(e.target.value) || 0)} min="0" max="100" step="0.5" /><span className="text-sm text-gray-500">%</span></div>}</div>); })}</div>
          </div>
          <div className="flex gap-2"><button type="submit" className="btn-primary text-sm">Guardar y Generar Links</button><button type="button" onClick={() => setShow(false)} className="btn-secondary text-sm">Cancelar</button></div>
        </form>
      )}
      <div className="card overflow-x-auto"><table className="w-full"><thead><tr><th className="table-header">Codigo</th><th className="table-header">Nombre</th><th className="table-header">Email</th><th className="table-header">Socio</th><th className="table-header">Sistemas</th><th className="table-header">Ventas</th></tr></thead><tbody className="divide-y divide-gray-100">{data.map((a: any) => <tr key={a.id} className="hover:bg-gray-50"><td data-label="Código" className="table-cell font-mono text-xs">{a.codigoAsesor}</td><td data-label="Nombre" className="table-cell font-medium">{a.usuario?.nombre}</td><td data-label="Email" className="table-cell text-gray-500">{a.usuario?.email}</td><td data-label="Socio" className="table-cell">{a.socio?.nombre} ({a.socio?.ubicacion})</td><td data-label="Sistemas" className="table-cell"><div className="flex flex-wrap gap-1 justify-end">{a.asesorSistemas?.map((as: any) => <span key={as.sistemaId} className="inline-block px-2 py-0.5 bg-blue-50 text-blue-700 rounded text-xs">{as.sistema?.nombre} ({as.comisionPorcentaje}%)</span>)}</div></td><td data-label="Ventas" className="table-cell">{a._count?.ventas || 0}</td></tr>)}</tbody></table></div>
    </div>
  );
}

// ═══════ CLIENTES (MARKETING) ═════════════════════════════
function ClientesTab() {
  const [data, setData] = useState<any[]>([]);
  const [resumen, setResumen] = useState<any>(null);
  const [filtros, setFiltros] = useState({ search: "", rfc: "", sistemaId: "", socioId: "", giro: "", plan: "", tamanoEmpresa: "", origen: "", etiquetas: "", fechaDesde: "", fechaHasta: "" });
  const [sistemas, setSistemas] = useState<any[]>([]);
  const [socios, setSocios] = useState<any[]>([]);
  const [selected, setSelected] = useState<any>(null);
  const [view, setView] = useState<"table" | "cards">("table");

  const load = useCallback(async () => {
    const p = new URLSearchParams(); Object.entries(filtros).forEach(([k, v]) => { if (v) p.set(k, v); });
    const [rC, rSis, rSoc] = await Promise.all([fetch(`/api/clientes?${p}`), fetch("/api/sistemas"), fetch("/api/socios")]);
    const [dC, dSis, dSoc] = await Promise.all([rC.json(), rSis.json(), rSoc.json()]);
    if (dC.data) setData(dC.data); if (dC.resumen) setResumen(dC.resumen);
    if (dSis.data) setSistemas(dSis.data); if (dSoc.data) setSocios(dSoc.data);
  }, [filtros]);
  useEffect(() => { load(); }, [load]);

  const giros = [...new Set(data.map(c => c.giro).filter(Boolean))] as string[];
  const planes = [...new Set(data.flatMap((c: any) => c.ventas?.map((v: any) => v.plan)).filter(Boolean))] as string[];
  const tags = [...new Set(data.flatMap((c: any) => (c.etiquetas || "").split(",").map((t: string) => t.trim()).filter(Boolean)))] as string[];

  return (
    <div className="space-y-4">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <h2 className="text-xl font-bold text-gray-800">Clientes</h2>
        <div className="flex items-center gap-2">
          <button onClick={() => setView("table")} className={`text-xs px-3 py-1.5 rounded-lg border ${view === "table" ? "bg-primary-50 border-primary-300 text-primary-700" : "border-gray-200 text-gray-500"}`}>Tabla</button>
          <button onClick={() => setView("cards")} className={`text-xs px-3 py-1.5 rounded-lg border ${view === "cards" ? "bg-primary-50 border-primary-300 text-primary-700" : "border-gray-200 text-gray-500"}`}>Tarjetas</button>
        </div>
      </div>

      {/* Filtros */}
      <div className="card">
        <p className="text-xs font-semibold text-gray-400 uppercase tracking-wider mb-3">Filtros de Busqueda</p>
        <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-2">
          <input className="input-field text-sm" placeholder="Buscar nombre / RFC" value={filtros.search} onChange={e => setFiltros({ ...filtros, search: e.target.value })} />
          <input className="input-field text-sm" placeholder="RFC" value={filtros.rfc} onChange={e => setFiltros({ ...filtros, rfc: e.target.value })} />
          <select className="input-field text-sm" value={filtros.sistemaId} onChange={e => setFiltros({ ...filtros, sistemaId: e.target.value })}><option value="">Todos los sistemas</option>{sistemas.map(s => <option key={s.id} value={s.id}>{s.nombre}</option>)}</select>
          <select className="input-field text-sm" value={filtros.socioId} onChange={e => setFiltros({ ...filtros, socioId: e.target.value })}><option value="">Todos los socios</option>{socios.map(s => <option key={s.id} value={s.id}>{s.nombre}</option>)}</select>
          <select className="input-field text-sm" value={filtros.giro} onChange={e => setFiltros({ ...filtros, giro: e.target.value })}><option value="">Todos los giros</option>{giros.map(g => <option key={g} value={g}>{g}</option>)}</select>
          <select className="input-field text-sm" value={filtros.plan} onChange={e => setFiltros({ ...filtros, plan: e.target.value })}><option value="">Todos los planes</option>{planes.map(p => <option key={p} value={p}>{p}</option>)}</select>
          <select className="input-field text-sm" value={filtros.tamanoEmpresa} onChange={e => setFiltros({ ...filtros, tamanoEmpresa: e.target.value })}><option value="">Todos los tamanos</option><option value="Micro">Micro</option><option value="Pequeña">Pequena</option><option value="Mediana">Mediana</option><option value="Grande">Grande</option></select>
          <select className="input-field text-sm" value={filtros.origen} onChange={e => setFiltros({ ...filtros, origen: e.target.value })}><option value="">Todos los origenes</option><option value="Referido">Referido</option><option value="Web">Web</option><option value="Llamada">Llamada</option><option value="Feria">Feria</option><option value="Redes">Redes Sociales</option></select>
          <input className="input-field text-sm" type="date" value={filtros.fechaDesde} onChange={e => setFiltros({ ...filtros, fechaDesde: e.target.value })} />
          <input className="input-field text-sm" type="date" value={filtros.fechaHasta} onChange={e => setFiltros({ ...filtros, fechaHasta: e.target.value })} />
        </div>
        <div className="flex flex-wrap gap-1.5 mt-3">
          {tags.slice(0, 12).map(tag => (
            <button key={tag} onClick={() => setFiltros({ ...filtros, etiquetas: filtros.etiquetas === tag ? "" : tag })}
              className={`text-[11px] px-2 py-0.5 rounded-full transition-colors ${filtros.etiquetas === tag ? "bg-primary-100 text-primary-700 border border-primary-300" : "bg-gray-100 text-gray-600 border border-gray-200 hover:bg-gray-200"}`}>{tag}</button>
          ))}
        </div>
      </div>

      {/* Resumen */}
      {resumen && (
        <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
          <div className="stat-card"><span className="text-xs text-gray-500">Total Clientes</span><span className="text-xl font-bold text-blue-600">{resumen.totalClientes}</span></div>
          <div className="stat-card"><span className="text-xs text-gray-500">Total Ventas</span><span className="text-xl font-bold text-orange-600">{resumen.totalVentas}</span></div>
          <div className="stat-card"><span className="text-xs text-gray-500">Subtotal</span><span className="text-xl font-bold text-green-600">{fmt(resumen.subtotalTotal)}</span></div>
          <div className="stat-card"><span className="text-xs text-gray-500">Saldo Pendiente</span><span className="text-xl font-bold text-red-600">{fmt(resumen.saldoPendienteTotal)}</span></div>
        </div>
      )}

      {/* Tabla */}
      {view === "table" && (
        <div className="card overflow-x-auto">
          <table className="w-full"><thead><tr><th className="table-header">Cliente</th><th className="table-header">RFC</th><th className="table-header">Giro</th><th className="table-header">Tamano</th><th className="table-header">Sistema</th><th className="table-header">Plan</th><th className="table-header">Asesor</th><th className="table-header">Origen</th><th className="table-header">Subtotal</th><th className="table-header">Saldo</th><th className="table-header"></th></tr></thead>
          <tbody className="divide-y divide-gray-100">
            {data.map((c: any) => { const v = c.ventas?.[0]; return (
              <tr key={c.id} className="hover:bg-gray-50">
                <td className="table-cell"><p className="font-medium">{c.nombre}</p><p className="text-xs text-gray-400">{c.email || "\u2014"}</p></td>
                <td className="table-cell font-mono text-xs">{c.rfc || "\u2014"}</td>
                <td className="table-cell text-xs">{c.giro || "\u2014"}</td>
                <td className="table-cell">{c.tamanoEmpresa && <span className="inline-block px-2 py-0.5 rounded text-[11px] font-medium bg-gray-100 text-gray-600">{c.tamanoEmpresa}</span>}</td>
                <td className="table-cell text-sm">{c.sistema?.nombre}</td>
                <td className="table-cell">{v?.plan && <span className={`inline-block px-2 py-0.5 rounded text-[11px] font-medium ${v.plan==="Empresarial"?"bg-purple-50 text-purple-700":v.plan==="Profesional"?"bg-blue-50 text-blue-700":"bg-gray-100 text-gray-700"}`}>{v.plan}</span>}</td>
                <td className="table-cell text-sm">{v?.asesor?.usuario?.nombre || "\u2014"}</td>
                <td className="table-cell text-xs text-gray-500">{c.origen || "\u2014"}</td>
                <td className="table-cell font-medium text-sm">{fmt(v?.subtotal || 0)}</td>
                <td className="table-cell"><span className={v?.saldoPendiente>0?"text-red-600 font-medium text-sm":"text-green-600 text-sm"}>{fmt(v?.saldoPendiente || 0)}</span></td>
                <td className="table-cell"><button onClick={() => setSelected(c)} className="text-xs text-primary-600 hover:text-primary-800 font-medium">Detalle</button></td>
              </tr>
            );})}
            {data.length===0 && <tr><td colSpan={11} className="table-cell text-center text-gray-400 py-8">No se encontraron clientes</td></tr>}
          </tbody></table>
        </div>
      )}

      {/* Tarjetas */}
      {view === "cards" && (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {data.map((c: any) => { const v = c.ventas?.[0]; const t = (c.etiquetas||"").split(",").map((x:string)=>x.trim()).filter(Boolean); return (
            <div key={c.id} className="card hover:shadow-md transition-shadow cursor-pointer" onClick={() => setSelected(c)}>
              <div className="flex items-start justify-between mb-3">
                <div className="min-w-0"><h3 className="font-semibold text-gray-800 truncate">{c.nombre}</h3><p className="text-xs text-gray-400">{c.giro||"Sin giro"}{c.tamanoEmpresa?` \u00b7 ${c.tamanoEmpresa}`:""}</p></div>
                {v?.plan && <span className={`flex-shrink-0 px-2 py-0.5 rounded text-[10px] font-medium ${v.plan==="Empresarial"?"bg-purple-50 text-purple-700":v.plan==="Profesional"?"bg-blue-50 text-blue-700":"bg-gray-100 text-gray-700"}`}>{v.plan}</span>}
              </div>
              <div className="grid grid-cols-2 gap-2 text-xs mb-3">
                <div><span className="text-gray-400">RFC:</span> <span className="font-mono">{c.rfc||"N/A"}</span></div>
                <div><span className="text-gray-400">Sistema:</span> <span className="font-medium">{c.sistema?.nombre}</span></div>
                <div><span className="text-gray-400">Asesor:</span> <span>{v?.asesor?.usuario?.nombre||"N/A"}</span></div>
                <div><span className="text-gray-400">Origen:</span> <span>{c.origen||"N/A"}</span></div>
              </div>
              <div className="flex items-center justify-between border-t pt-3">
                <div><p className="text-xs text-gray-400">Pagado</p><p className="text-sm font-bold text-green-600">{fmt(v?.subtotal||0)}</p></div>
                <div className="text-right"><p className="text-xs text-gray-400">Saldo</p><p className={`text-sm font-bold ${v?.saldoPendiente>0?"text-red-600":"text-green-600"}`}>{fmt(v?.saldoPendiente||0)}</p></div>
              </div>
              {t.length>0 && <div className="flex flex-wrap gap-1 mt-3 pt-3 border-t">{t.map((tag:string)=><span key={tag} className="text-[10px] px-1.5 py-0.5 rounded bg-gray-100 text-gray-500">{tag}</span>)}</div>}
              {c.contactoNombre && <div className="mt-2 pt-2 border-t flex items-center gap-2 text-[11px] text-gray-400"><svg className="w-3.5 h-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M16 7a4 4 0 11-8 0 4 4 0 018 0zM12 14a7 7 0 00-7 7h14a7 7 0 00-7-7z"/></svg>{c.contactoNombre}{c.contactoPuesto?` \u2014 ${c.contactoPuesto}`:""}</div>}
            </div>
          );})}
          {data.length===0 && <div className="col-span-full card text-center text-gray-400 py-12">No se encontraron clientes</div>}
        </div>
      )}

      {/* Modal Detalle */}
      {selected && <ClienteDetailModal cliente={selected} onClose={() => setSelected(null)} />}
    </div>
  );
}

// ═══════ MODAL DETALLE CLIENTE ════════════════════════════
function ClienteDetailModal({ cliente, onClose }: { cliente: any; onClose: () => void }) {
  const v = cliente.ventas?.[0];
  const tags = (cliente.etiquetas||"").split(",").map((t:string)=>t.trim()).filter(Boolean);
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50" onClick={onClose}>
      <div className="bg-white rounded-2xl shadow-2xl w-full max-w-2xl max-h-[90vh] overflow-y-auto" onClick={e => e.stopPropagation()}>
        <div className="sticky top-0 bg-white border-b px-6 py-4 rounded-t-2xl flex items-center justify-between">
          <div><h3 className="text-lg font-bold text-gray-800">{cliente.nombre}</h3><p className="text-sm text-gray-500">{cliente.giro||"Sin giro registrado"}</p></div>
          <button onClick={onClose} className="p-2 hover:bg-gray-100 rounded-lg"><svg className="w-5 h-5 text-gray-400" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}><path strokeLinecap="round" strokeLinejoin="round" d="M6 18L18 6M6 6l12 12"/></svg></button>
        </div>
        <div className="p-6 space-y-5">
          <div><p className="text-xs font-semibold text-gray-400 uppercase tracking-wider mb-3">Informacion General</p>
            <div className="grid grid-cols-2 md:grid-cols-3 gap-3">
              <IF label="RFC" value={cliente.rfc||"N/A"} mono /><IF label="Email" value={cliente.email||"N/A"} />
              <IF label="Telefono" value={cliente.telefono||"N/A"} /><IF label="Direccion" value={cliente.direccion||"N/A"} span />
              <IF label="Giro / Industria" value={cliente.giro||"N/A"} /><IF label="Tamano de Empresa" value={cliente.tamanoEmpresa||"N/A"} badge />
              <IF label="Origen del Lead" value={cliente.origen||"N/A"} />
            </div>
          </div>
          {cliente.contactoNombre && <div><p className="text-xs font-semibold text-gray-400 uppercase tracking-wider mb-3">Contacto Clave</p>
            <div className="flex items-center gap-3 p-3 bg-gray-50 rounded-lg">
              <div className="w-10 h-10 bg-primary-100 rounded-full flex items-center justify-center"><span className="text-sm font-bold text-primary-600">{cliente.contactoNombre.split(" ").map((n:string)=>n[0]).join("").slice(0,2).toUpperCase()}</span></div>
              <div><p className="font-medium text-gray-800">{cliente.contactoNombre}</p><p className="text-sm text-gray-500">{cliente.contactoPuesto||"Sin puesto registrado"}</p></div>
            </div>
          </div>}
          <div><p className="text-xs font-semibold text-gray-400 uppercase tracking-wider mb-3">Sistema y Plan Contratado</p>
            <div className="grid grid-cols-2 gap-3">
              <IF label="Sistema" value={cliente.sistema?.nombre||"N/A"} /><IF label="Plan" value={v?.plan||"N/A"} badge />
              <IF label="Precio del Plan" value={v?.planPrecio?fmt(v.planPrecio):"N/A"} /><IF label="Estado de Venta" value={v?.estado||"N/A"} badge />
              <IF label="Fecha de Activacion" value={v?.fechaActivacion?new Date(v.fechaActivacion).toLocaleDateString("es-MX"):"N/A"} />
              <IF label="Proxima Renovacion" value={v?.fechaRenovacion?new Date(v.fechaRenovacion).toLocaleDateString("es-MX"):"N/A"} />
            </div>
          </div>
          <div><p className="text-xs font-semibold text-gray-400 uppercase tracking-wider mb-3">Asesor y Datos de Venta</p>
            <div className="grid grid-cols-2 gap-3">
              <IF label="Asesor" value={v?.asesor?.usuario?.nombre||"N/A"} />
              <IF label="Socio Comercial" value={`${v?.asesor?.socio?.nombre||"N/A"} (${v?.asesor?.socio?.ubicacion||""})`} />
              <IF label="Subtotal Pagado" value={fmt(v?.subtotal||0)} highlight /><IF label="Saldo Pendiente" value={fmt(v?.saldoPendiente||0)} highlight />
              <IF label="Total Venta" value={fmt(v?.total||0)} />
              <IF label="Comision Generada" value={v?.comision?`${fmt(v.comision.montoComision)} (${v.comision.porcentaje}%)`:"Sin comision"} />
              <IF label="Fecha de Venta" value={v?.fechaVenta?new Date(v.fechaVenta).toLocaleDateString("es-MX"):"N/A"} />
              <IF label="Notas" value={v?.notas||"Sin notas"} />
            </div>
          </div>
          {tags.length>0 && <div><p className="text-xs font-semibold text-gray-400 uppercase tracking-wider mb-2">Etiquetas</p><div className="flex flex-wrap gap-2">{tags.map((tag:string)=><span key={tag} className="px-2.5 py-1 bg-gray-100 text-gray-600 rounded-full text-xs font-medium">{tag}</span>)}</div></div>}
        </div>
        <div className="border-t px-6 py-4 flex justify-end"><button onClick={onClose} className="btn-secondary text-sm">Cerrar</button></div>
      </div>
    </div>
  );
}
function IF({ label, value, mono, badge, highlight, span }: { label: string; value: string; mono?: boolean; badge?: boolean; highlight?: boolean; span?: boolean }) {
  return <div className={span?"col-span-full":""}><p className="text-[11px] text-gray-400 mb-0.5">{label}</p><p className={`text-sm ${mono?"font-mono":""} ${badge?"inline-block px-2 py-0.5 bg-gray-100 rounded text-xs font-medium":""} ${highlight?"font-bold text-gray-800":"text-gray-700"}`}>{value}</p></div>;
}

// ═══════ VENTAS ═══════════════════════════════════════════
function VentasTab() {
  const [data, setData] = useState<any[]>([]);
  const [resumen, setResumen] = useState<any>(null);
  const [f, setF] = useState({ sistemaId: "", socioId: "", estado: "", plan: "", fechaDesde: "", fechaHasta: "" });
  const [sistemas, setSistemas] = useState<any[]>([]);
  const [socios, setSocios] = useState<any[]>([]);
  const load = useCallback(async () => { const p = new URLSearchParams(); Object.entries(f).forEach(([k,v])=>{if(v)p.set(k,v);}); const [rV,rSis,rSoc]=await Promise.all([fetch(`/api/ventas?${p}`),fetch("/api/sistemas"),fetch("/api/socios")]); const [dV,dSis,dSoc]=await Promise.all([rV.json(),rSis.json(),rSoc.json()]); if(dV.data)setData(dV.data); if(dV.resumen)setResumen(dV.resumen); if(dSis.data)setSistemas(dSis.data); if(dSoc.data)setSocios(dSoc.data); }, [f]);
  useEffect(()=>{load();},[load]);
  const ec = (e:string)=>{switch(e){case"ACTIVA":return"bg-green-100 text-green-700";case"COMPLETADA":return"bg-blue-100 text-blue-700";case"CANCELADA":return"bg-red-100 text-red-700";default:return"bg-gray-100 text-gray-700";}};
  return (
    <div className="space-y-4">
      <h2 className="text-xl font-bold text-gray-800">Ventas</h2>
      <div className="card"><div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-2">
        <select className="input-field text-sm" value={f.sistemaId} onChange={e=>setF({...f,sistemaId:e.target.value})}><option value="">Todos los sistemas</option>{sistemas.map(s=><option key={s.id} value={s.id}>{s.nombre}</option>)}</select>
        <select className="input-field text-sm" value={f.socioId} onChange={e=>setF({...f,socioId:e.target.value})}><option value="">Todos los socios</option>{socios.map(s=><option key={s.id} value={s.id}>{s.nombre}</option>)}</select>
        <select className="input-field text-sm" value={f.estado} onChange={e=>setF({...f,estado:e.target.value})}><option value="">Todos los estados</option><option value="ACTIVA">Activa</option><option value="COMPLETADA">Completada</option><option value="CANCELADA">Cancelada</option></select>
        <select className="input-field text-sm" value={f.plan} onChange={e=>setF({...f,plan:e.target.value})}><option value="">Todos los planes</option><option value="Básico">Basico</option><option value="Profesional">Profesional</option><option value="Empresarial">Empresarial</option></select>
        <input className="input-field text-sm" type="date" value={f.fechaDesde} onChange={e=>setF({...f,fechaDesde:e.target.value})} />
        <input className="input-field text-sm" type="date" value={f.fechaHasta} onChange={e=>setF({...f,fechaHasta:e.target.value})} />
      </div></div>
      {resumen && <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
        <div className="stat-card"><span className="text-xs text-gray-500">Total Ventas</span><span className="text-xl font-bold">{resumen.totalVentas}</span></div>
        <div className="stat-card"><span className="text-xs text-gray-500">Subtotal</span><span className="text-xl font-bold text-green-600">{fmt(resumen.subtotalTotal)}</span></div>
        <div className="stat-card"><span className="text-xs text-gray-500">Saldo Pendiente</span><span className="text-xl font-bold text-red-600">{fmt(resumen.saldoPendienteTotal)}</span></div>
        <div className="stat-card"><span className="text-xs text-gray-500">Comisiones</span><span className="text-xl font-bold text-amber-600">{fmt(resumen.comisionTotal)}</span></div>
      </div>}
      <div className="card overflow-x-auto"><table className="w-full"><thead><tr><th className="table-header">Cliente</th><th className="table-header">RFC</th><th className="table-header">Sistema</th><th className="table-header">Plan</th><th className="table-header">Asesor / Socio</th><th className="table-header">Subtotal</th><th className="table-header">Saldo</th><th className="table-header">Comision</th><th className="table-header">Estado</th><th className="table-header">Fecha</th></tr></thead><tbody className="divide-y divide-gray-100">
        {data.map((v:any)=>(<tr key={v.id} className="hover:bg-gray-50">
          <td className="table-cell font-medium">{v.cliente?.nombre}</td><td className="table-cell font-mono text-xs">{v.cliente?.rfc||"\u2014"}</td><td className="table-cell">{v.sistema?.nombre}</td>
          <td className="table-cell">{v.plan&&<span className={`inline-block px-2 py-0.5 rounded text-[11px] font-medium ${v.plan==="Empresarial"?"bg-purple-50 text-purple-700":v.plan==="Profesional"?"bg-blue-50 text-blue-700":"bg-gray-100 text-gray-700"}`}>{v.plan}</span>}</td>
          <td className="table-cell text-sm"><p>{v.asesor?.usuario?.nombre}</p><p className="text-xs text-gray-400">{v.asesor?.socio?.nombre} ({v.asesor?.socio?.ubicacion})</p></td>
          <td className="table-cell font-medium">{fmt(v.subtotal)}</td><td className="table-cell"><span className={v.saldoPendiente>0?"text-red-600 font-medium":"text-green-600"}>{fmt(v.saldoPendiente)}</span></td>
          <td className="table-cell">{v.comision?<div><span className="font-medium text-amber-600">{fmt(v.comision.montoComision)}</span><span className="text-xs text-gray-400 ml-1">({v.comision.porcentaje}%)</span></div>:"\u2014"}</td>
          <td className="table-cell"><span className={`inline-block px-2 py-0.5 rounded-full text-xs font-medium ${ec(v.estado)}`}>{v.estado}</span></td>
          <td className="table-cell text-xs text-gray-500">{new Date(v.fechaVenta).toLocaleDateString("es-MX")}</td>
        </tr>))}
      </tbody></table></div>
    </div>
  );
}

// ═══════ COMISIONES ═══════════════════════════════════════
function ComisionesTab() {
  const [data, setData] = useState<any[]>([]);
  const [resumen, setResumen] = useState<any>(null);
  const [f, setF] = useState({ estado: "", fechaDesde: "", fechaHasta: "", asesorId: "" });
  const [asesores, setAsesores] = useState<any[]>([]);
  const load = useCallback(async () => { const p = new URLSearchParams(); Object.entries(f).forEach(([k,v])=>{if(v)p.set(k,v);}); const [rC,rA]=await Promise.all([fetch(`/api/comisiones?${p}`),fetch("/api/asesores")]); const [dC,dA]=await Promise.all([rC.json(),rA.json()]); if(dC.data)setData(dC.data); if(dC.resumen)setResumen(dC.resumen); if(dA.data)setAsesores(dA.data); }, [f]);
  useEffect(()=>{load();},[load]);
  const pagar = async (id:string) => { const r = await fetch("/api/comisiones",{method:"PATCH",headers:{"Content-Type":"application/json"},body:JSON.stringify({id,estado:"PAGADA"})}); if(r.ok){toast.success("Comision marcada como pagada");load();} };
  return (
    <div className="space-y-4">
      <h2 className="text-xl font-bold text-gray-800">Comisiones</h2>
      <div className="card"><div className="grid grid-cols-2 md:grid-cols-4 gap-2">
        <select className="input-field text-sm" value={f.estado} onChange={e=>setF({...f,estado:e.target.value})}><option value="">Todos los estados</option><option value="PENDIENTE">Pendiente</option><option value="PAGADA">Pagada</option><option value="CANCELADA">Cancelada</option></select>
        <select className="input-field text-sm" value={f.asesorId} onChange={e=>setF({...f,asesorId:e.target.value})}><option value="">Todos los asesores</option>{asesores.map(a=><option key={a.id} value={a.id}>{a.usuario?.nombre}</option>)}</select>
        <input className="input-field text-sm" type="date" value={f.fechaDesde} onChange={e=>setF({...f,fechaDesde:e.target.value})} />
        <input className="input-field text-sm" type="date" value={f.fechaHasta} onChange={e=>setF({...f,fechaHasta:e.target.value})} />
      </div></div>
      {resumen && <div className="grid grid-cols-2 md:grid-cols-5 gap-3">
        <div className="stat-card"><span className="text-xs text-gray-500">Total</span><span className="text-xl font-bold">{resumen.totalComisiones}</span></div>
        <div className="stat-card"><span className="text-xs text-gray-500">Monto Total</span><span className="text-xl font-bold text-amber-600">{fmt(resumen.montoTotal)}</span></div>
        <div className="stat-card"><span className="text-xs text-gray-500">Pendientes</span><span className="text-xl font-bold text-orange-600">{resumen.pendientes} ({fmt(resumen.montoPendiente)})</span></div>
        <div className="stat-card"><span className="text-xs text-gray-500">Pagadas</span><span className="text-xl font-bold text-green-600">{resumen.pagadas} ({fmt(resumen.montoPagado)})</span></div>
      </div>}
      <div className="card overflow-x-auto"><table className="w-full"><thead><tr><th className="table-header">Asesor</th><th className="table-header">Socio</th><th className="table-header">Cliente / RFC</th><th className="table-header">Sistema</th><th className="table-header">Subtotal</th><th className="table-header">% Comision</th><th className="table-header">Monto Comision</th><th className="table-header">Estado</th><th className="table-header">Accion</th></tr></thead><tbody className="divide-y divide-gray-100">
        {data.map((c:any)=>(<tr key={c.id} className="hover:bg-gray-50">
          <td className="table-cell font-medium">{c.venta?.asesor?.usuario?.nombre}</td><td className="table-cell text-sm">{c.venta?.asesor?.socio?.nombre}</td>
          <td className="table-cell"><p className="text-sm">{c.venta?.cliente?.nombre}</p><p className="text-xs text-gray-400">{c.venta?.cliente?.rfc||"\u2014"}</p></td>
          <td className="table-cell">{c.venta?.sistema?.nombre}</td><td className="table-cell">{fmt(c.venta?.subtotal||0)}</td><td className="table-cell">{c.porcentaje}%</td>
          <td className="table-cell font-bold text-amber-600">{fmt(c.montoComision)}</td>
          <td className="table-cell"><span className={`inline-block px-2 py-0.5 rounded-full text-xs font-medium ${c.estado==="PAGADA"?"bg-green-100 text-green-700":c.estado==="CANCELADA"?"bg-red-100 text-red-700":"bg-yellow-100 text-yellow-700"}`}>{c.estado}</span></td>
          <td className="table-cell">{c.estado==="PENDIENTE"&&<button onClick={()=>pagar(c.id)} className="btn-success text-xs py-1 px-2">Marcar Pagada</button>}</td>
        </tr>))}
      </tbody></table></div>
    </div>
  );
}

// ═══════ CONEXIONES ═══════════════════════════════════════
function ConexionesTab() {
  const [data, setData] = useState<any[]>([]);
  const [sistemas, setSistemas] = useState<any[]>([]);
  const [show, setShow] = useState(false);
  const [syncing, setSyncing] = useState<string|null>(null);
  const [f, setF] = useState({ sistemaId:"", nombre:"", tipo:"MYSQL", host:"", puerto:3306, baseDatos:"", usuario:"", contrasena:"", ssl:false });
  const load = useCallback(async()=>{const[rC,rS]=await Promise.all([fetch("/api/conexiones"),fetch("/api/sistemas")]);const[dC,dS]=await Promise.all([rC.json(),rS.json()]);if(Array.isArray(dC))setData(dC);if(dS.data)setSistemas(dS.data);},[]);
  useEffect(()=>{load();},[load]);
  const create = async(e:React.FormEvent)=>{e.preventDefault();await fetch("/api/conexiones",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify(f)});toast.success("Conexion registrada");setShow(false);load();};
  const sync = async(id:string)=>{setSyncing(id);const r=await fetch("/api/sync",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({conexionId:id})});const d=await r.json();if(d.estado==="EXITOSO")toast.success(`Sync: ${d.nuevos} nuevos`);else if(d.estado==="PARCIAL")toast.success(`Sync parcial: ${d.nuevos} nuevos`);else toast.error(`Sync fallido`);setSyncing(null);load();};
  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between"><h2 className="text-xl font-bold text-gray-800">Conexiones a Sistemas Externos</h2><button onClick={()=>setShow(!show)} className="btn-primary text-sm">+ Nueva Conexion</button></div>
      {show && <form onSubmit={create} className="card space-y-3"><div className="grid grid-cols-1 md:grid-cols-2 gap-3">
        <select className="input-field" value={f.sistemaId} onChange={e=>setF({...f,sistemaId:e.target.value})} required><option value="">Seleccionar sistema...</option>{sistemas.map(s=><option key={s.id} value={s.id}>{s.nombre}</option>)}</select>
        <input className="input-field" placeholder="Nombre de la conexion" value={f.nombre} onChange={e=>setF({...f,nombre:e.target.value})} required />
        <select className="input-field" value={f.tipo} onChange={e=>setF({...f,tipo:e.target.value})}><option value="MYSQL">MySQL</option><option value="POSTGRES">PostgreSQL</option><option value="SQLSERVER">SQL Server</option><option value="API_REST">API REST</option></select>
        <input className="input-field" placeholder="Host / IP" value={f.host} onChange={e=>setF({...f,host:e.target.value})} required />
        <input className="input-field" type="number" placeholder="Puerto" value={f.puerto} onChange={e=>setF({...f,puerto:parseInt(e.target.value)||3306})} />
        <input className="input-field" placeholder="Base de datos" value={f.baseDatos} onChange={e=>setF({...f,baseDatos:e.target.value})} required />
        <input className="input-field" placeholder="Usuario BD" value={f.usuario} onChange={e=>setF({...f,usuario:e.target.value})} required />
        <input className="input-field" type="password" placeholder="Contrasena BD" value={f.contrasena} onChange={e=>setF({...f,contrasena:e.target.value})} required />
        <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={f.ssl} onChange={e=>setF({...f,ssl:e.target.checked})}/>Usar SSL</label>
      </div><div className="flex gap-2"><button type="submit" className="btn-primary text-sm">Guardar Conexion</button><button type="button" onClick={()=>setShow(false)} className="btn-secondary text-sm">Cancelar</button></div></form>}
      <div className="card overflow-x-auto"><table className="w-full"><thead><tr><th className="table-header">Sistema</th><th className="table-header">Nombre Conexion</th><th className="table-header">Tipo</th><th className="table-header">Host</th><th className="table-header">BD</th><th className="table-header">Ultima Sync</th><th className="table-header">Accion</th></tr></thead><tbody className="divide-y divide-gray-100">
        {data.map((c:any)=>(<tr key={c.id} className="hover:bg-gray-50"><td className="table-cell font-medium">{c.sistema?.nombre}</td><td className="table-cell">{c.nombre}</td><td className="table-cell"><span className="inline-block px-2 py-0.5 bg-gray-100 rounded text-xs font-mono">{c.tipo}</span></td><td className="table-cell text-sm">{c.host}:{c.puerto}</td><td className="table-cell text-sm">{c.baseDatos}</td><td className="table-cell text-xs text-gray-500">{c.ultimaSync?new Date(c.ultimaSync).toLocaleString("es-MX"):"Nunca"}</td><td className="table-cell"><button onClick={()=>sync(c.id)} disabled={syncing===c.id} className="btn-primary text-xs py-1 px-3">{syncing===c.id?"Sincronizando...":"Sincronizar"}</button></td></tr>))}
        {data.length===0 && <tr><td colSpan={7} className="table-cell text-center text-gray-400 py-8">No hay conexiones configuradas.</td></tr>}
      </tbody></table></div>
    </div>
  );
}

// ═══════ USUARIOS ═════════════════════════════════════════
const ROLES_STAFF_UI = [
  { v: "ADMIN", l: "Administrador", desc: "Acceso total a toda la plataforma" },
  { v: "OPERADOR", l: "Operador", desc: "Opera los sistemas asignados (alta/edición)" },
  { v: "SOPORTE", l: "Soporte", desc: "Atiende y consulta los sistemas asignados" },
  { v: "SOLO_LECTURA", l: "Solo lectura", desc: "Solo consulta, sin cambios" },
];

function UsuariosTab() {
  const [data, setData] = useState<any[]>([]);
  const [resumen, setResumen] = useState<any>(null);
  const [sistemas, setSistemas] = useState<any[]>([]);
  const [filtros, setFiltros] = useState({ search: "", rol: "", sistemaId: "", activo: "" });
  const [editing, setEditing] = useState<any | null>(null); // objeto usuario, o {} para nuevo

  const load = useCallback(async () => {
    const p = new URLSearchParams();
    Object.entries(filtros).forEach(([k, v]) => { if (v) p.set(k, v); });
    const [rU, rS] = await Promise.all([fetch(`/api/usuarios?${p}`), fetch("/api/sistemas")]);
    const [dU, dS] = await Promise.all([rU.json(), rS.json()]);
    if (dU.data) setData(dU.data);
    if (dU.resumen) setResumen(dU.resumen);
    if (dS.data) setSistemas(dS.data);
  }, [filtros]);
  useEffect(() => { load(); }, [load]);

  const toggleActivo = async (u: any) => {
    const r = await fetch(`/api/usuarios/${u.id}`, {
      method: u.activo ? "DELETE" : "PATCH",
      headers: { "Content-Type": "application/json" },
      body: u.activo ? undefined : JSON.stringify({ activo: true }),
    });
    const d = await r.json();
    if (r.ok) { toast.success(u.activo ? "Usuario desactivado" : "Usuario reactivado"); load(); }
    else toast.error(d.error || "No se pudo actualizar");
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h2 className="text-xl font-bold text-gray-800">Usuarios</h2>
          <p className="text-sm text-gray-500">Crea usuarios internos y define a qué sistemas puede acceder cada uno.</p>
        </div>
        <button onClick={() => setEditing({})} className="btn-primary text-sm">+ Nuevo Usuario</button>
      </div>

      {resumen && (
        <div className="grid grid-cols-2 md:grid-cols-6 gap-3">
          <div className="stat-card"><span className="text-xs text-gray-500">Total</span><span className="text-xl font-bold text-gray-800">{resumen.total}</span></div>
          <div className="stat-card"><span className="text-xs text-gray-500">Activos</span><span className="text-xl font-bold text-green-600">{resumen.activos}</span></div>
          {["ADMIN", "OPERADOR", "SOPORTE", "ASESOR"].map((r) => (
            <div key={r} className="stat-card"><span className="text-xs text-gray-500">{r === "SOLO_LECTURA" ? "Lectura" : r.charAt(0) + r.slice(1).toLowerCase()}</span><span className="text-xl font-bold text-gray-700">{resumen.porRol?.[r] || 0}</span></div>
          ))}
        </div>
      )}

      <div className="card"><div className="grid grid-cols-2 md:grid-cols-4 gap-2">
        <input className="input-field text-sm" placeholder="Buscar nombre / email" value={filtros.search} onChange={e => setFiltros({ ...filtros, search: e.target.value })} />
        <select className="input-field text-sm" value={filtros.rol} onChange={e => setFiltros({ ...filtros, rol: e.target.value })}><option value="">Todos los roles</option>{["ADMIN", "OPERADOR", "SOPORTE", "SOLO_LECTURA", "ASESOR"].map(r => <option key={r} value={r}>{r}</option>)}</select>
        <select className="input-field text-sm" value={filtros.sistemaId} onChange={e => setFiltros({ ...filtros, sistemaId: e.target.value })}><option value="">Todos los sistemas</option>{sistemas.map(s => <option key={s.id} value={s.id}>{s.nombre}</option>)}</select>
        <select className="input-field text-sm" value={filtros.activo} onChange={e => setFiltros({ ...filtros, activo: e.target.value })}><option value="">Activos e inactivos</option><option value="true">Solo activos</option><option value="false">Solo inactivos</option></select>
      </div></div>

      <div className="card overflow-x-auto"><table className="w-full"><thead><tr><th className="table-header">Usuario</th><th className="table-header">Rol</th><th className="table-header">Acceso a sistemas</th><th className="table-header">Estado</th><th className="table-header">Acciones</th></tr></thead><tbody className="divide-y divide-gray-100">
        {data.map((u: any) => (
          <tr key={u.id} className={`hover:bg-gray-50 ${!u.activo ? "opacity-50" : ""}`}>
            <td className="table-cell"><p className="font-medium">{u.nombre}</p><p className="text-xs text-gray-400">{u.email}</p>{u.asesor && <span className="text-[10px] text-gray-400 font-mono">{u.asesor.codigoAsesor}</span>}</td>
            <td className="table-cell"><span className={`inline-block px-2 py-0.5 rounded-full text-xs font-medium ${ROL_BADGE[u.rol] || "bg-gray-100 text-gray-600"}`}>{u.rol}</span></td>
            <td className="table-cell">{u.rol === "ADMIN" ? <span className="text-xs text-gray-400 italic">Todos los sistemas</span> : (
              <div className="flex flex-wrap gap-1">
                {(u.sistemasAcceso || []).filter((a: any) => a.activo).map((a: any) => (
                  <span key={a.id} className="inline-flex items-center gap-1 px-2 py-0.5 bg-blue-50 text-blue-700 rounded text-xs">{a.sistema?.nombre}<span className="text-[9px] text-blue-400">{a.permiso[0]}</span></span>
                ))}
                {(u.sistemasAcceso || []).filter((a: any) => a.activo).length === 0 && <span className="text-xs text-gray-300">Sin acceso</span>}
              </div>
            )}</td>
            <td className="table-cell">{u.activo ? <span className="inline-block px-2 py-0.5 rounded-full text-xs font-medium bg-green-100 text-green-700">Activo</span> : <span className="inline-block px-2 py-0.5 rounded-full text-xs font-medium bg-gray-200 text-gray-500">Inactivo</span>}</td>
            <td className="table-cell"><div className="flex gap-2">
              <button onClick={() => setEditing(u)} className="text-xs text-primary-600 hover:text-primary-800 font-medium">Editar</button>
              <button onClick={() => toggleActivo(u)} className={`text-xs font-medium ${u.activo ? "text-red-500 hover:text-red-700" : "text-green-600 hover:text-green-800"}`}>{u.activo ? "Desactivar" : "Reactivar"}</button>
            </div></td>
          </tr>
        ))}
        {data.length === 0 && <tr><td colSpan={5} className="table-cell text-center text-gray-400 py-8">No hay usuarios que coincidan.</td></tr>}
      </tbody></table></div>

      {editing && <UsuarioModal usuario={editing} sistemas={sistemas} onClose={() => setEditing(null)} onSaved={() => { setEditing(null); load(); }} />}
    </div>
  );
}

// ═══════ MODAL CREAR / EDITAR USUARIO ═════════════════════
function UsuarioModal({ usuario, sistemas, onClose, onSaved }: { usuario: any; sistemas: any[]; onClose: () => void; onSaved: () => void }) {
  const esNuevo = !usuario.id;
  const esAsesor = usuario.rol === "ASESOR";
  const [f, setF] = useState({
    nombre: usuario.nombre || "",
    email: usuario.email || "",
    password: "",
    rol: esNuevo ? "OPERADOR" : usuario.rol,
    telefono: usuario.telefono || "",
  });
  const [accesos, setAccesos] = useState<Record<string, string>>(() => {
    const m: Record<string, string> = {};
    (usuario.sistemasAcceso || []).forEach((a: any) => { if (a.activo) m[a.sistemaId] = a.permiso; });
    return m;
  });
  const [saving, setSaving] = useState(false);

  const esAdmin = f.rol === "ADMIN";
  const toggleSis = (id: string) => setAccesos(p => { const n = { ...p }; if (n[id]) delete n[id]; else n[id] = "LECTURA"; return n; });
  const setPerm = (id: string, perm: string) => setAccesos(p => ({ ...p, [id]: perm }));

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    const sistemasPayload = esAdmin ? [] : Object.entries(accesos).map(([sistemaId, permiso]) => ({ sistemaId, permiso }));
    const payload: any = { nombre: f.nombre, email: f.email, telefono: f.telefono, sistemas: sistemasPayload };
    if (!esAsesor) payload.rol = f.rol;
    if (f.password.trim()) payload.password = f.password;

    const r = await fetch(esNuevo ? "/api/usuarios" : `/api/usuarios/${usuario.id}`, {
      method: esNuevo ? "POST" : "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });
    const d = await r.json();
    setSaving(false);
    if (r.ok) { toast.success(esNuevo ? "Usuario creado" : "Usuario actualizado"); onSaved(); }
    else toast.error(d.error || "No se pudo guardar");
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50" onClick={onClose}>
      <form onClick={e => e.stopPropagation()} onSubmit={submit} className="bg-white rounded-2xl shadow-2xl w-full max-w-xl max-h-[90vh] overflow-y-auto">
        <div className="sticky top-0 bg-white border-b px-6 py-4 rounded-t-2xl flex items-center justify-between">
          <h3 className="text-lg font-bold text-gray-800">{esNuevo ? "Nuevo Usuario" : `Editar: ${usuario.nombre}`}</h3>
          <button type="button" onClick={onClose} className="p-2 hover:bg-gray-100 rounded-lg"><svg className="w-5 h-5 text-gray-400" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}><path strokeLinecap="round" strokeLinejoin="round" d="M6 18L18 6M6 6l12 12" /></svg></button>
        </div>
        <div className="p-6 space-y-4">
          {esAsesor && <div className="bg-amber-50 border border-amber-200 rounded-lg px-3 py-2 text-xs text-amber-700">Este usuario es un <b>Asesor</b>. Su rol, socio y comisiones se gestionan en el módulo Asesores; aquí solo puedes ajustar datos básicos, contraseña y accesos.</div>}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            <div><label className="block text-xs font-medium text-gray-500 mb-1">Nombre completo *</label><input className="input-field" value={f.nombre} onChange={e => setF({ ...f, nombre: e.target.value })} required /></div>
            <div><label className="block text-xs font-medium text-gray-500 mb-1">Email *</label><input className="input-field" type="email" value={f.email} onChange={e => setF({ ...f, email: e.target.value })} required /></div>
            <div><label className="block text-xs font-medium text-gray-500 mb-1">{esNuevo ? "Contraseña *" : "Nueva contraseña (opcional)"}</label><input className="input-field" type="password" value={f.password} onChange={e => setF({ ...f, password: e.target.value })} placeholder={esNuevo ? "" : "Dejar vacío para no cambiar"} required={esNuevo} /></div>
            <div><label className="block text-xs font-medium text-gray-500 mb-1">Teléfono</label><input className="input-field" value={f.telefono} onChange={e => setF({ ...f, telefono: e.target.value })} /></div>
          </div>

          {!esAsesor && (
            <div>
              <label className="block text-xs font-medium text-gray-500 mb-1">Rol</label>
              <div className="grid grid-cols-2 gap-2">
                {ROLES_STAFF_UI.map(r => (
                  <button type="button" key={r.v} onClick={() => setF({ ...f, rol: r.v })} className={`text-left p-2.5 rounded-lg border transition-colors ${f.rol === r.v ? "border-primary-400 bg-primary-50" : "border-gray-200 hover:border-gray-300"}`}>
                    <p className="text-sm font-medium text-gray-800">{r.l}</p><p className="text-[11px] text-gray-400">{r.desc}</p>
                  </button>
                ))}
              </div>
            </div>
          )}

          <div>
            <label className="block text-xs font-medium text-gray-500 mb-2">Acceso a sistemas</label>
            {esAdmin ? (
              <div className="bg-gray-50 border border-gray-200 rounded-lg px-3 py-3 text-sm text-gray-500">Un <b>Administrador</b> accede a todos los sistemas automáticamente.</div>
            ) : (
              <div className="space-y-2">
                {sistemas.map(s => {
                  const sel = accesos[s.id];
                  return (
                    <div key={s.id} className={`flex items-center gap-3 p-2.5 border rounded-lg ${sel ? "border-primary-200 bg-primary-50/40" : "border-gray-200"}`}>
                      <input type="checkbox" checked={!!sel} onChange={() => toggleSis(s.id)} className="w-4 h-4" />
                      <span className="flex-1 text-sm text-gray-700">{s.nombre}</span>
                      {sel && (
                        <select value={sel} onChange={e => setPerm(s.id, e.target.value)} className="text-xs border border-gray-200 rounded-md px-2 py-1">
                          <option value="LECTURA">Lectura</option><option value="ESCRITURA">Escritura</option><option value="ADMIN">Admin</option>
                        </select>
                      )}
                    </div>
                  );
                })}
                {sistemas.length === 0 && <p className="text-xs text-gray-400">No hay sistemas registrados todavía.</p>}
              </div>
            )}
          </div>
        </div>
        <div className="border-t px-6 py-4 flex justify-end gap-2 sticky bottom-0 bg-white">
          <button type="button" onClick={onClose} className="btn-secondary text-sm">Cancelar</button>
          <button type="submit" disabled={saving} className="btn-primary text-sm">{saving ? "Guardando..." : esNuevo ? "Crear Usuario" : "Guardar Cambios"}</button>
        </div>
      </form>
    </div>
  );
}
