"use client";

import { useState, useEffect } from "react";
import { useRouter } from "next/navigation";
import ResponsiveTableLabels from "./ResponsiveTableLabels";

// ─── Tipos ─────────────────────────────────────────────────
export interface NavItem {
  key: string;
  label: string;
  icon?: string; // SVG path o similar (opcional)
}

interface SidebarLayoutProps {
  session: {
    nombre: string;
    email: string;
    rol: "ADMIN" | "ASESOR";
    asesor?: { codigoAsesor?: string; socioNombre?: string; socioUbicacion?: string } | null;
  };
  navItems: NavItem[];
  activeTab: string;
  onTabChange: (key: string) => void;
  onLogout: () => void;
  children: React.ReactNode;
}

// ─── Iconos SVG (sin emojis, profesionales) ────────────────
const IconDashboard = () => (
  <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.8}>
    <path strokeLinecap="round" strokeLinejoin="round" d="M4 6a2 2 0 012-2h2a2 2 0 012 2v2a2 2 0 01-2 2H6a2 2 0 01-2-2V6zm10 0a2 2 0 012-2h2a2 2 0 012 2v2a2 2 0 01-2 2h-2a2 2 0 01-2-2V6zM4 16a2 2 0 012-2h2a2 2 0 012 2v2a2 2 0 01-2 2H6a2 2 0 01-2-2v-2zm10 0a2 2 0 012-2h2a2 2 0 012 2v2a2 2 0 01-2 2h-2a2 2 0 01-2-2v-2z" />
  </svg>
);
const IconSystem = () => (
  <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.8}>
    <path strokeLinecap="round" strokeLinejoin="round" d="M9.75 17L9 20l-1 1h8l-1-1-.75-3M3 13h18M5 17h14a2 2 0 002-2V5a2 2 0 00-2-2H5a2 2 0 00-2 2v10a2 2 0 002 2z" />
  </svg>
);
const IconPartners = () => (
  <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.8}>
    <path strokeLinecap="round" strokeLinejoin="round" d="M19 21V5a2 2 0 00-2-2H7a2 2 0 00-2 2v16m14 0h2m-2 0h-5m-9 0H3m2 0h5M9 7h1m-1 4h1m4-4h1m-1 4h1m-5 10v-5a1 1 0 011-1h2a1 1 0 011 1v5m-4 0h4" />
  </svg>
);
const IconAdvisors = () => (
  <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.8}>
    <path strokeLinecap="round" strokeLinejoin="round" d="M17 20h5v-2a3 3 0 00-5.356-1.857M17 20H7m10 0v-2c0-.656-.126-1.283-.356-1.857M7 20H2v-2a3 3 0 015.356-1.857M7 20v-2c0-.656.126-1.283.356-1.857m0 0a5.002 5.002 0 019.288 0M15 7a3 3 0 11-6 0 3 3 0 016 0zm6 3a2 2 0 11-4 0 2 2 0 014 0zM7 10a2 2 0 11-4 0 2 2 0 014 0z" />
  </svg>
);
const IconClients = () => (
  <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.8}>
    <path strokeLinecap="round" strokeLinejoin="round" d="M12 4.354a4 4 0 110 5.292M15 21H3v-1a6 6 0 0112 0v1zm0 0h6v-1a6 6 0 00-9-5.197M13 7a4 4 0 11-8 0 4 4 0 018 0z" />
  </svg>
);
const IconSales = () => (
  <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.8}>
    <path strokeLinecap="round" strokeLinejoin="round" d="M12 8c-1.657 0-3 .895-3 2s1.343 2 3 2 3 .895 3 2-1.343 2-3 2m0-8c1.11 0 2.08.402 2.599 1M12 8V7m0 1v8m0 0v1m0-1c-1.11 0-2.08-.402-2.599-1M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
  </svg>
);
const IconCommission = () => (
  <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.8}>
    <path strokeLinecap="round" strokeLinejoin="round" d="M9 7h6m0 10v-3m-3 3h.01M9 17h.01M9 14h.01M12 14h.01M15 11h.01M12 11h.01M9 11h.01M7 21h10a2 2 0 002-2V5a2 2 0 00-2-2H7a2 2 0 00-2 2v14a2 2 0 002 2z" />
  </svg>
);
const IconConnections = () => (
  <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.8}>
    <path strokeLinecap="round" strokeLinejoin="round" d="M13 10V3L4 14h7v7l9-11h-7z" />
  </svg>
);
const IconRegister = () => (
  <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.8}>
    <path strokeLinecap="round" strokeLinejoin="round" d="M12 9v3m0 0v3m0-3h3m-3 0H9m12 0a9 9 0 11-18 0 9 9 0 0118 0z" />
  </svg>
);
const IconLinks = () => (
  <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.8}>
    <path strokeLinecap="round" strokeLinejoin="round" d="M13.828 10.172a4 4 0 00-5.656 0l-4 4a4 4 0 105.656 5.656l1.102-1.101m-.758-4.899a4 4 0 005.656 0l4-4a4 4 0 00-5.656-5.656l-1.1 1.1" />
  </svg>
);

const IconUsuarios = () => (
  <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.8}>
    <path strokeLinecap="round" strokeLinejoin="round" d="M15 7a3 3 0 11-6 0 3 3 0 016 0zM9 14a6 6 0 00-6 6h12M17 11l2 2 4-4" />
  </svg>
);

const iconMap: Record<string, JSX.Element> = {
  dashboard: <IconDashboard />,
  sistemas: <IconSystem />,
  socios: <IconPartners />,
  asesores: <IconAdvisors />,
  usuarios: <IconUsuarios />,
  clientes: <IconClients />,
  ventas: <IconSales />,
  comisiones: <IconCommission />,
  conexiones: <IconConnections />,
  "mis-comisiones": <IconCommission />,
  "mis-ventas": <IconSales />,
  "mis-clientes": <IconClients />,
  "mis-links": <IconLinks />,
  registrar: <IconRegister />,
};

// ─── Componente Principal ──────────────────────────────────
export default function SidebarLayout({
  session,
  navItems,
  activeTab,
  onTabChange,
  onLogout,
  children,
}: SidebarLayoutProps) {
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  // Cerrar sidebar en resize a desktop
  useEffect(() => {
    const handleResize = () => {
      if (window.innerWidth >= 1024) {
        setMobileMenuOpen(false);
      }
    };
    window.addEventListener("resize", handleResize);
    return () => window.removeEventListener("resize", handleResize);
  }, []);

  const rolBadge = session.rol === "ADMIN"
    ? "bg-red-100 text-red-700"
    : "bg-green-100 text-green-700";

  return (
    <div className="min-h-screen bg-gray-50 flex">
      {/* Etiqueta automáticamente las tablas para el modo responsivo (móvil) */}
      <ResponsiveTableLabels />
      {/* ─── Overlay móvil ─────────────────────────────── */}
      {mobileMenuOpen && (
        <div
          className="fixed inset-0 z-30 bg-black/50 lg:hidden"
          onClick={() => setMobileMenuOpen(false)}
        />
      )}

      {/* ─── Sidebar ────────────────────────────────────── */}
      <aside
        className={`
          fixed inset-y-0 left-0 z-40 w-60 bg-white border-r border-gray-200
          transform transition-transform duration-200 ease-in-out
          lg:translate-x-0 lg:static lg:z-auto
          ${mobileMenuOpen ? "translate-x-0" : "-translate-x-full"}
          flex flex-col
        `}
      >
        {/* Logo / Marca */}
        <div className="flex items-center gap-3 h-16 px-5 border-b border-gray-100 flex-shrink-0">
          <img
            src="/CONEKTI_logo.png"
            alt="CONEKTI"
            className="h-9 w-auto object-contain"
          />
        </div>

        {/* Navegación */}
        <nav className="flex-1 overflow-y-auto py-3 px-3 min-h-0">
          <p className="px-3 mb-2 text-[10px] font-semibold text-gray-400 uppercase tracking-wider">
            Navegacion
          </p>
          {navItems.map((item) => (
            <button
              key={item.key}
              onClick={() => {
                onTabChange(item.key);
                setMobileMenuOpen(false);
              }}
              className={`
                w-full flex items-center gap-3 px-3 py-2.5 mb-0.5 rounded-lg text-sm font-medium
                transition-colors duration-150 text-left
                ${activeTab === item.key
                  ? "bg-primary-50 text-primary-700"
                  : "text-gray-600 hover:bg-gray-50 hover:text-gray-900"
                }
              `}
            >
              <span className={activeTab === item.key ? "text-primary-600" : "text-gray-400"}>
                {iconMap[item.key] || null}
              </span>
              <span className="truncate">{item.label}</span>
            </button>
          ))}
        </nav>

        {/* Usuario en sidebar */}
        <div className="border-t border-gray-100 p-4 flex-shrink-0">
          <div className="flex items-center gap-3">
            <div className="w-8 h-8 bg-gray-200 rounded-full flex items-center justify-center flex-shrink-0">
              <span className="text-xs font-medium text-gray-600">
                {session.nombre.split(" ").map(n => n[0]).join("").slice(0, 2).toUpperCase()}
              </span>
            </div>
            <div className="min-w-0 flex-1">
              <p className="text-sm font-medium text-gray-700 truncate">{session.nombre}</p>
              <span className={`inline-block px-1.5 py-0.5 text-[10px] font-medium rounded ${rolBadge}`}>
                {session.rol}
              </span>
              {session.asesor && (
                <p className="text-[10px] text-gray-400 truncate">
                  {session.asesor.socioNombre}
                </p>
              )}
            </div>
          </div>
          <button
            onClick={onLogout}
            className="mt-3 w-full text-xs text-gray-500 hover:text-red-600 transition-colors text-left py-1"
          >
            Cerrar sesion
          </button>
        </div>
      </aside>

      {/* ─── Contenido Principal ────────────────────────── */}
      <div className="flex-1 flex flex-col min-w-0">
        {/* Header Superior */}
        <header className="bg-white border-b border-gray-200 h-16 flex items-center px-4 lg:px-6 flex-shrink-0">
          {/* Botón hamburger (móvil) */}
          <button
            onClick={() => setMobileMenuOpen(true)}
            className="lg:hidden mr-3 p-2 rounded-lg hover:bg-gray-100"
          >
            <svg className="w-5 h-5 text-gray-600" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
              <path strokeLinecap="round" strokeLinejoin="round" d="M4 6h16M4 12h16M4 18h16" />
            </svg>
          </button>

          <div className="flex-1" />

          <div className="flex items-center gap-3">
            <div className="hidden sm:block text-right">
              <p className="text-sm font-medium text-gray-700">{session.nombre}</p>
              <p className="text-xs text-gray-400">
                <span className={`inline-block px-2 py-0.5 rounded-full font-medium text-[10px] ${rolBadge}`}>
                  {session.rol}
                </span>
                {session.asesor && (
                  <span className="ml-1"> &middot; {session.asesor.socioNombre}</span>
                )}
              </p>
            </div>
            <button
              onClick={onLogout}
              className="hidden sm:inline-flex text-sm text-gray-500 hover:text-red-600 transition-colors border border-gray-200 rounded-lg px-3 py-1.5"
            >
              Salir
            </button>
          </div>
        </header>

        {/* Contenido de la página */}
        <main className="flex-1 overflow-auto p-4 lg:p-6">
          {children}
        </main>
      </div>
    </div>
  );
}
