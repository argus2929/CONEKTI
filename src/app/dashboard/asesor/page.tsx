"use client";

import { useState, useEffect, useCallback } from "react";
import { useRouter } from "next/navigation";
import toast from "react-hot-toast";
import SidebarLayout, { type NavItem } from "@/components/SidebarLayout";

const fmt = (n: number) =>
  new Intl.NumberFormat("es-MX", { style: "currency", currency: "MXN" }).format(n);

const navItems: NavItem[] = [
  { key: "mis-comisiones", label: "Mis Comisiones" },
  { key: "mis-ventas", label: "Mis Ventas" },
  { key: "mis-clientes", label: "Mis Clientes" },
  { key: "mis-links", label: "Mis Links de Venta" },
  { key: "registrar", label: "Registrar Cliente" },
];

export default function AsesorDashboard() {
  const router = useRouter();
  const [session, setSession] = useState<any>(null);
  const [tab, setTab] = useState("mis-comisiones");
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetch("/api/auth/me")
      .then(r => r.json())
      .then(d => { if (d.error || d.rol !== "ASESOR") router.push("/"); else setSession(d); })
      .catch(() => router.push("/"));
  }, [router]);
  useEffect(() => { if (session) setLoading(false); }, [session]);

  const logout = async () => { await fetch("/api/auth/me", { method: "DELETE" }); router.push("/"); };

  if (loading) return <div className="min-h-screen flex items-center justify-center bg-gray-50"><div className="animate-spin h-10 w-10 border-4 border-primary-600 border-t-transparent rounded-full" /></div>;
  if (!session) return null;

  return (
    <SidebarLayout session={session} navItems={navItems} activeTab={tab} onTabChange={setTab} onLogout={logout}>
      {tab === "mis-comisiones" && <MisComisionesTab />}
      {tab === "mis-ventas" && <MisVentasTab />}
      {tab === "mis-clientes" && <MisClientesTab />}
      {tab === "mis-links" && <MisLinksTab />}
      {tab === "registrar" && <RegistrarClienteTab />}
    </SidebarLayout>
  );
}

// ─── Mis Comisiones ────────────────────────────────────────
function MisComisionesTab() {
  const [data, setData] = useState<any[]>([]);
  const [resumen, setResumen] = useState<any>(null);
  const load = useCallback(async () => { const r = await fetch("/api/comisiones"); const d = await r.json(); if (d.data) setData(d.data); if (d.resumen) setResumen(d.resumen); }, []);
  useEffect(() => { load(); }, [load]);
  return (
    <div className="space-y-4">
      <h2 className="text-xl font-bold text-gray-800">Mis Comisiones</h2>
      {resumen && <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
        <div className="stat-card"><span className="text-xs text-gray-500">Total Comisiones</span><span className="text-xl font-bold">{resumen.totalComisiones}</span></div>
        <div className="stat-card"><span className="text-xs text-gray-500">Monto Total</span><span className="text-xl font-bold text-amber-600">{fmt(resumen.montoTotal)}</span></div>
        <div className="stat-card"><span className="text-xs text-gray-500">Pendientes</span><span className="text-xl font-bold text-orange-600">{fmt(resumen.montoPendiente)}</span></div>
        <div className="stat-card"><span className="text-xs text-gray-500">Pagadas</span><span className="text-xl font-bold text-green-600">{fmt(resumen.montoPagado)}</span></div>
      </div>}
      <div className="card overflow-x-auto"><table className="w-full"><thead><tr><th className="table-header">Cliente</th><th className="table-header">RFC</th><th className="table-header">Sistema</th><th className="table-header">Venta</th><th className="table-header">%</th><th className="table-header">Comision</th><th className="table-header">Estado</th><th className="table-header">Fecha</th></tr></thead><tbody className="divide-y divide-gray-100">
        {data.map((c: any) => (<tr key={c.id} className="hover:bg-gray-50">
          <td className="table-cell font-medium">{c.venta?.cliente?.nombre}</td><td className="table-cell font-mono text-xs">{c.venta?.cliente?.rfc || "\u2014"}</td><td className="table-cell">{c.venta?.sistema?.nombre}</td>
          <td className="table-cell">{fmt(c.venta?.subtotal || 0)}</td><td className="table-cell">{c.porcentaje}%</td>
          <td className="table-cell font-bold text-amber-600">{fmt(c.montoComision)}</td>
          <td className="table-cell"><span className={`inline-block px-2 py-0.5 rounded-full text-xs font-medium ${c.estado==="PAGADA"?"bg-green-100 text-green-700":c.estado==="CANCELADA"?"bg-red-100 text-red-700":"bg-yellow-100 text-yellow-700"}`}>{c.estado}</span></td>
          <td className="table-cell text-xs text-gray-500">{new Date(c.fechaCalculo).toLocaleDateString("es-MX")}</td>
        </tr>))}
        {data.length===0 && <tr><td colSpan={8} className="table-cell text-center text-gray-400 py-8">Aun no tienes comisiones</td></tr>}
      </tbody></table></div>
    </div>
  );
}

// ─── Mis Ventas ────────────────────────────────────────────
function MisVentasTab() {
  const [data, setData] = useState<any[]>([]);
  const load = useCallback(async () => { const r = await fetch("/api/ventas"); const d = await r.json(); if (d.data) setData(d.data); }, []);
  useEffect(() => { load(); }, [load]);
  return (
    <div className="space-y-4">
      <h2 className="text-xl font-bold text-gray-800">Mis Ventas</h2>
      <div className="card overflow-x-auto"><table className="w-full"><thead><tr><th className="table-header">Cliente</th><th className="table-header">RFC</th><th className="table-header">Sistema</th><th className="table-header">Plan</th><th className="table-header">Subtotal</th><th className="table-header">Saldo</th><th className="table-header">Comision</th><th className="table-header">Estado</th><th className="table-header">Fecha</th></tr></thead><tbody className="divide-y divide-gray-100">
        {data.map((v: any) => (<tr key={v.id} className="hover:bg-gray-50">
          <td className="table-cell font-medium">{v.cliente?.nombre}</td><td className="table-cell font-mono text-xs">{v.cliente?.rfc || "\u2014"}</td><td className="table-cell">{v.sistema?.nombre}</td>
          <td className="table-cell">{v.plan && <span className="inline-block px-2 py-0.5 rounded text-[11px] font-medium bg-gray-100 text-gray-700">{v.plan}</span>}</td>
          <td className="table-cell">{fmt(v.subtotal)}</td><td className="table-cell"><span className={v.saldoPendiente>0?"text-red-600 font-medium":"text-green-600"}>{fmt(v.saldoPendiente)}</span></td>
          <td className="table-cell">{v.comision?fmt(v.comision.montoComision):"\u2014"}</td>
          <td className="table-cell"><span className={`inline-block px-2 py-0.5 rounded-full text-xs font-medium ${v.estado==="ACTIVA"?"bg-green-100 text-green-700":v.estado==="CANCELADA"?"bg-red-100 text-red-700":"bg-gray-100 text-gray-700"}`}>{v.estado}</span></td>
          <td className="table-cell text-xs text-gray-500">{new Date(v.fechaVenta).toLocaleDateString("es-MX")}</td>
        </tr>))}
      </tbody></table></div>
    </div>
  );
}

// ─── Mis Clientes ──────────────────────────────────────────
function MisClientesTab() {
  const [data, setData] = useState<any[]>([]);
  const load = useCallback(async () => { const r = await fetch("/api/clientes"); const d = await r.json(); if (d.data) setData(d.data); }, []);
  useEffect(() => { load(); }, [load]);
  return (
    <div className="space-y-4">
      <h2 className="text-xl font-bold text-gray-800">Mis Clientes</h2>
      <div className="card overflow-x-auto"><table className="w-full"><thead><tr><th className="table-header">Nombre</th><th className="table-header">RFC</th><th className="table-header">Email</th><th className="table-header">Sistema</th><th className="table-header">Plan</th><th className="table-header">Fecha</th></tr></thead><tbody className="divide-y divide-gray-100">
        {data.map((c: any) => { const v = c.ventas?.[0]; return (<tr key={c.id} className="hover:bg-gray-50">
          <td className="table-cell font-medium">{c.nombre}</td><td className="table-cell font-mono text-xs">{c.rfc || "\u2014"}</td><td className="table-cell text-gray-500">{c.email || "\u2014"}</td>
          <td className="table-cell">{c.sistema?.nombre}</td><td className="table-cell">{v?.plan || "\u2014"}</td>
          <td className="table-cell text-xs text-gray-500">{new Date(c.creadoEn).toLocaleDateString("es-MX")}</td>
        </tr>);})}
        {data.length===0 && <tr><td colSpan={6} className="table-cell text-center text-gray-400 py-8">Aun no tienes clientes</td></tr>}
      </tbody></table></div>
    </div>
  );
}

// ─── Mis Links ─────────────────────────────────────────────
function MisLinksTab() {
  const [data, setData] = useState<any[]>([]);
  const load = useCallback(async () => { const r = await fetch("/api/links"); const d = await r.json(); if (Array.isArray(d)) setData(d); }, []);
  useEffect(() => { load(); }, [load]);
  const copiar = (url: string) => { navigator.clipboard.writeText(`${window.location.origin}${url}`); toast.success("Link copiado al portapapeles"); };
  return (
    <div className="space-y-4">
      <h2 className="text-xl font-bold text-gray-800">Mis Links de Venta</h2>
      <p className="text-sm text-gray-500">Comparte estos links con tus clientes para que se registren directamente en cada sistema.</p>
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {data.map((l: any) => (
          <div key={l.id} className="card flex items-center justify-between">
            <div><p className="font-medium text-gray-800">{l.sistema?.nombre}</p><p className="text-xs text-gray-400 font-mono mt-1">{l.codigo}</p><p className="text-xs text-gray-400">{l.clics} clics</p></div>
            <button onClick={() => copiar(l.url)} className="btn-primary text-xs py-1.5 px-3">Copiar Link</button>
          </div>
        ))}
        {data.length===0 && <div className="col-span-2 card text-center text-gray-400 py-8">No tienes links de venta asignados aun.</div>}
      </div>
    </div>
  );
}

// ─── Registrar Cliente ─────────────────────────────────────
function RegistrarClienteTab() {
  const [sistemas, setSistemas] = useState<any[]>([]);
  const [f, setF] = useState({ sistemaId: "", nombre: "", rfc: "", email: "", telefono: "", direccion: "", giro: "", tamanoEmpresa: "", origen: "", etiquetas: "", subtotal: 0, saldoPendiente: 0, plan: "", planPrecio: 0, contactoNombre: "", contactoPuesto: "", notas: "" });
  const [submitting, setSubmitting] = useState(false);
  useEffect(() => { fetch("/api/sistemas").then(r=>r.json()).then(d=>{if(d.data)setSistemas(d.data);}); }, []);
  const submit = async (e: React.FormEvent) => { e.preventDefault(); setSubmitting(true);
    const r = await fetch("/api/clientes", { method: "POST", headers: {"Content-Type":"application/json"}, body: JSON.stringify({ ...f, total: f.subtotal }) });
    if (r.ok) { toast.success("Cliente registrado exitosamente"); setF({ sistemaId:"",nombre:"",rfc:"",email:"",telefono:"",direccion:"",giro:"",tamanoEmpresa:"",origen:"",etiquetas:"",subtotal:0,saldoPendiente:0,plan:"",planPrecio:0,contactoNombre:"",contactoPuesto:"",notas:"" }); }
    else { const d = await r.json(); toast.error(d.error || "Error al registrar"); }
    setSubmitting(false);
  };
  return (
    <div className="space-y-4 max-w-2xl">
      <h2 className="text-xl font-bold text-gray-800">Registrar Nuevo Cliente</h2>
      <form onSubmit={submit} className="card space-y-4">
        <select className="input-field" value={f.sistemaId} onChange={e=>setF({...f,sistemaId:e.target.value})} required><option value="">Seleccionar sistema...</option>{sistemas.map(s=><option key={s.id} value={s.id}>{s.nombre}</option>)}</select>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          <input className="input-field" placeholder="Nombre completo *" value={f.nombre} onChange={e=>setF({...f,nombre:e.target.value})} required />
          <input className="input-field" placeholder="RFC" value={f.rfc} onChange={e=>setF({...f,rfc:e.target.value.toUpperCase()})} />
          <input className="input-field" type="email" placeholder="Email" value={f.email} onChange={e=>setF({...f,email:e.target.value})} />
          <input className="input-field" placeholder="Telefono" value={f.telefono} onChange={e=>setF({...f,telefono:e.target.value})} />
          <input className="input-field" placeholder="Giro / Industria" value={f.giro} onChange={e=>setF({...f,giro:e.target.value})} />
          <select className="input-field" value={f.tamanoEmpresa} onChange={e=>setF({...f,tamanoEmpresa:e.target.value})}><option value="">Tamano de empresa</option><option value="Micro">Micro</option><option value="Pequeña">Pequena</option><option value="Mediana">Mediana</option><option value="Grande">Grande</option></select>
          <select className="input-field" value={f.origen} onChange={e=>setF({...f,origen:e.target.value})}><option value="">Origen del lead</option><option value="Referido">Referido</option><option value="Web">Web</option><option value="Llamada">Llamada</option><option value="Feria">Feria</option><option value="Redes">Redes Sociales</option></select>
          <input className="input-field" placeholder="Etiquetas (separadas por coma)" value={f.etiquetas} onChange={e=>setF({...f,etiquetas:e.target.value})} />
          <input className="input-field" placeholder="Contacto clave (nombre)" value={f.contactoNombre} onChange={e=>setF({...f,contactoNombre:e.target.value})} />
          <input className="input-field" placeholder="Puesto del contacto" value={f.contactoPuesto} onChange={e=>setF({...f,contactoPuesto:e.target.value})} />
        </div>
        <input className="input-field" placeholder="Direccion" value={f.direccion} onChange={e=>setF({...f,direccion:e.target.value})} />
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          <select className="input-field" value={f.plan} onChange={e=>setF({...f,plan:e.target.value})}><option value="">Plan contratado</option><option value="Basico">Basico</option><option value="Profesional">Profesional</option><option value="Empresarial">Empresarial</option><option value="Prueba 30 dias">Prueba 30 dias</option></select>
          <input className="input-field" type="number" step="0.01" placeholder="Precio del plan" value={f.planPrecio||""} onChange={e=>setF({...f,planPrecio:parseFloat(e.target.value)||0})} />
          <div><label className="block text-sm font-medium text-gray-600 mb-1">Subtotal / Monto Pagado</label><input className="input-field" type="number" step="0.01" min="0" value={f.subtotal||""} onChange={e=>setF({...f,subtotal:parseFloat(e.target.value)||0})} /></div>
          <div><label className="block text-sm font-medium text-gray-600 mb-1">Saldo Pendiente</label><input className="input-field" type="number" step="0.01" min="0" value={f.saldoPendiente||""} onChange={e=>setF({...f,saldoPendiente:parseFloat(e.target.value)||0})} /></div>
        </div>
        <textarea className="input-field" placeholder="Notas" rows={2} value={f.notas} onChange={e=>setF({...f,notas:e.target.value})} />
        <button type="submit" disabled={submitting} className="btn-success w-full py-3">{submitting?"Registrando...":"Registrar Cliente"}</button>
      </form>
    </div>
  );
}
