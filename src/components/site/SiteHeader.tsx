import { Link } from "@tanstack/react-router";
import { Menu, X, ShieldCheck } from "lucide-react";
import { useState } from "react";
import { assets } from "./brand-assets";

const NAV = [
  { href: "#nosotros", label: "Nosotros" },
  { href: "#proyectos", label: "Proyectos" },
  { href: "#liga", label: "La Liga" },
  { href: "#liderazgo", label: "Liderazgo" },
  { href: "#entidades", label: "Entidades" },
  { href: "#contacto", label: "Contacto" },
];

export function SiteHeader() {
  const [open, setOpen] = useState(false);
  return (
    <header className="sticky top-0 z-50 border-b border-border/60 bg-background/85 backdrop-blur-md">
      <div className="mx-auto flex h-16 max-w-7xl items-center justify-between gap-4 px-4 sm:px-6">
        <a href="#inicio" className="flex min-w-0 items-center gap-3">
          <img src={assets.ticoLogo} alt="" width={40} height={40} className="h-10 w-10 shrink-0 rounded-full" />
          <span className="truncate font-display text-xl font-bold uppercase tracking-wider">
            Tico <span className="text-gold">DEVs</span>
          </span>
        </a>
        <nav className="hidden items-center gap-6 lg:flex" aria-label="Principal">
          {NAV.map((n) => (
            <a key={n.href} href={n.href} className="text-sm text-muted-foreground transition-colors hover:text-gold">
              {n.label}
            </a>
          ))}
        </nav>
        <div className="hidden items-center gap-3 lg:flex">
          <Link to="/admin" className="inline-flex items-center gap-1.5 text-sm text-muted-foreground hover:text-gold">
            <ShieldCheck className="h-4 w-4" /> Admin
          </Link>
          <a href="#solicitud" className="rounded-md bg-gold-gradient px-4 py-2 text-sm font-semibold text-primary-foreground shadow-gold">
            Solicitar ingreso
          </a>
        </div>
        <button
          className="rounded-md p-2 text-foreground lg:hidden"
          onClick={() => setOpen((v) => !v)}
          aria-label={open ? "Cerrar menú" : "Abrir menú"}
          aria-expanded={open}
        >
          {open ? <X className="h-6 w-6" /> : <Menu className="h-6 w-6" />}
        </button>
      </div>
      {open && (
        <nav className="border-t border-border/60 bg-background px-4 pb-4 lg:hidden" aria-label="Móvil">
          {NAV.map((n) => (
            <a key={n.href} href={n.href} onClick={() => setOpen(false)} className="block py-3 text-base text-foreground">
              {n.label}
            </a>
          ))}
          <div className="mt-2 flex gap-3">
            <a href="#solicitud" onClick={() => setOpen(false)} className="flex-1 rounded-md bg-gold-gradient px-4 py-2.5 text-center font-semibold text-primary-foreground">
              Solicitar ingreso
            </a>
            <Link to="/admin" className="inline-flex items-center gap-1.5 rounded-md border border-border px-4 py-2.5 text-sm">
              <ShieldCheck className="h-4 w-4" /> Admin
            </Link>
          </div>
        </nav>
      )}
    </header>
  );
}
