import { createFileRoute, Link } from "@tanstack/react-router";
import { Suspense } from "react";
import { Trophy, Users, Sparkles, Gamepad2, ShieldCheck, Mail, Crown } from "lucide-react";
import { SiteHeader } from "@/components/site/SiteHeader";
import { ApplicationForm } from "@/components/site/ApplicationForm";
import { assets } from "@/components/site/brand-assets";
import { projectsQuery } from "@/lib/projects-query";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "Tico DEVs — Proyectos digitales, comunidades y Minecraft" },
      { name: "description", content: "Tico DEVs crea proyectos digitales, comunidades y experiencias. Conoce The Definitive Promerica League Minecraft y solicita tu ingreso." },
      { property: "og:title", content: "Tico DEVs — League Hub" },
      { property: "og:description", content: "Conoce The Definitive Promerica League Minecraft y solicita tu ingreso." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  loader: ({ context }) => context.queryClient.ensureQueryData(projectsQuery),
  component: Index,
});

function Eyebrow({ children }: { children: React.ReactNode }) {
  return <p className="font-display text-sm font-semibold uppercase tracking-[0.3em] text-gold">{children}</p>;
}
function H2({ children }: { children: React.ReactNode }) {
  return <h2 className="mt-2 font-display text-4xl font-bold uppercase leading-none sm:text-5xl">{children}</h2>;
}

const LEADERS = [
  { name: "Roosevelt Calderón", role: "CEO / Founder", founder: true },
  { name: "Auriel", role: "Co-CEO", founder: false },
  { name: "Donovan", role: "Co-CEO", founder: false },
];

function Index() {
  return (
    <div className="min-h-screen">
      <SiteHeader />
      <main>
        {/* Portada */}
        <section id="inicio" className="relative overflow-hidden bg-stadium">
          <div className="pitch-lines absolute inset-0 opacity-60" aria-hidden />
          <div className="relative mx-auto grid max-w-7xl items-center gap-10 px-4 py-16 sm:px-6 md:grid-cols-[1.1fr_0.9fr] md:py-24">
            <div className="animate-rise">
              <Eyebrow>Empresa creativa</Eyebrow>
              <h1 className="mt-3 font-display text-5xl font-bold uppercase leading-[0.95] sm:text-7xl">
                Creamos, desarrollamos <span className="text-gold-gradient">y conectamos</span>
              </h1>
              <p className="mt-5 max-w-xl text-lg text-muted-foreground">
                Tico DEVs desarrolla proyectos digitales, comunidades y experiencias, especialmente relacionadas con Minecraft y el entretenimiento.
              </p>
              <div className="mt-8 flex flex-wrap gap-3">
                <a href="#solicitud" className="rounded-md bg-gold-gradient px-6 py-3 font-semibold text-primary-foreground shadow-gold">Solicitar ingreso</a>
                <a href="#liga" className="rounded-md border border-gold/50 px-6 py-3 font-semibold text-gold hover:bg-gold-soft">Conocer la liga</a>
              </div>
            </div>
            <div className="relative mx-auto w-full max-w-[260px] animate-rise sm:max-w-sm">
              <div className="absolute -inset-6 rounded-full bg-gold/10 blur-3xl" aria-hidden />
              <div className="relative overflow-hidden rounded-2xl border border-gold/40 bg-pitch-deep shadow-gold">
                <img src={assets.founder} alt="Personaje pixelado de Roosevelt Calderón, fundador de Tico DEVs" width={310} height={381} fetchPriority="high" className="w-full [image-rendering:pixelated]" />
                <div className="border-t border-gold/30 bg-background/80 px-4 py-3">
                  <p className="font-display text-lg font-bold uppercase">Roosevelt Calderón</p>
                  <p className="text-sm text-gold">CEO / Founder · Tico DEVs</p>
                </div>
              </div>
              <img src={assets.lionsin} alt="Lionsin, mascota oficial de Tico DEVs" width={120} height={161} className="absolute -right-4 -top-6 w-20 rounded-xl border border-gold/40 shadow-gold sm:-right-8 sm:w-28" />
            </div>
          </div>
        </section>

        {/* Nosotros */}
        <section id="nosotros" className="mx-auto max-w-7xl scroll-mt-20 px-4 py-20 sm:px-6">
          <div className="grid items-center gap-10 md:grid-cols-[1fr_1fr]">
            <div>
              <Eyebrow>Quiénes somos</Eyebrow>
              <H2>Tico DEVs</H2>
              <p className="mt-5 text-muted-foreground">
                Somos una empresa creativa que desarrolla proyectos digitales, comunidades y experiencias. Nuestro objetivo es construir una comunidad grande, activa y organizada.
              </p>
              <div className="mt-8 grid gap-4 sm:grid-cols-3">
                {[{ i: Sparkles, t: "Proyectos digitales" }, { i: Users, t: "Comunidades" }, { i: Gamepad2, t: "Experiencias" }].map(({ i: Icon, t }) => (
                  <div key={t} className="rounded-lg border border-border bg-card p-4">
                    <Icon className="h-6 w-6 text-gold" />
                    <p className="mt-2 font-semibold">{t}</p>
                  </div>
                ))}
              </div>
            </div>
            <div className="grid grid-cols-2 gap-4">
              <figure className="rounded-xl border border-gold/30 bg-card p-4 text-center">
                <img src={assets.ticoLogo} alt="Logo de Tico DEVs" width={300} height={300} loading="lazy" className="mx-auto w-full rounded-full" />
                <figcaption className="mt-3 text-sm text-muted-foreground">Identidad Tico DEVs</figcaption>
              </figure>
              <figure className="rounded-xl border border-gold/30 bg-card p-4 text-center">
                <img src={assets.lionsin} alt="Lionsin, mascota oficial" width={300} height={402} loading="lazy" className="mx-auto w-full rounded-lg [image-rendering:pixelated]" />
                <figcaption className="mt-3 text-sm text-muted-foreground">Lionsin · Mascota oficial</figcaption>
              </figure>
            </div>
          </div>
        </section>

        {/* Proyectos */}
        <section id="proyectos" className="scroll-mt-20 border-y border-border bg-charcoal/60 py-20">
          <div className="mx-auto max-w-7xl px-4 sm:px-6">
            <Eyebrow>Proyectos</Eyebrow>
            <H2>Actuales y futuros</H2>
            <div className="mt-10 grid gap-6 md:grid-cols-2">
              <a href="#liga" className="group rounded-xl border border-gold/40 bg-card p-6 transition-colors hover:border-gold">
                <span className="inline-flex items-center gap-1.5 rounded-full bg-gold-soft px-3 py-1 text-xs font-semibold uppercase text-gold">
                  <Trophy className="h-3.5 w-3.5" /> Proyecto insignia · Activo
                </span>
                <h3 className="mt-4 font-display text-3xl font-bold uppercase">The Definitive Promerica League Minecraft</h3>
                <p className="mt-2 text-muted-foreground">Liga de fútbol y roleplay dentro de Minecraft.</p>
                <span className="mt-4 inline-block text-sm text-gold group-hover:underline">Ver la liga →</span>
              </a>
              <div className="rounded-xl border border-dashed border-border bg-background/40 p-6">
                <span className="inline-flex rounded-full bg-muted px-3 py-1 text-xs font-semibold uppercase text-muted-foreground">Próximamente</span>
                <h3 className="mt-4 font-display text-3xl font-bold uppercase text-muted-foreground">Nuevos proyectos</h3>
                <p className="mt-2 text-muted-foreground">Tico DEVs seguirá desarrollando nuevos proyectos. Se anunciarán aquí cuando estén listos.</p>
              </div>
            </div>
          </div>
        </section>

        {/* Liga */}
        <section id="liga" className="relative scroll-mt-20 overflow-hidden bg-stadium py-20">
          <div className="pitch-lines absolute inset-0 opacity-40" aria-hidden />
          <div className="relative mx-auto grid max-w-7xl items-center gap-10 px-4 sm:px-6 md:grid-cols-[0.8fr_1.2fr]">
            <img src={assets.ligaLogo} alt="Logo de Liga Promerica — Primera División Costarricense de Minecraft" width={1254} height={1254} loading="lazy" className="mx-auto w-full max-w-sm rounded-2xl border border-gold/40 shadow-gold" />
            <div>
              <Eyebrow>Proyecto insignia</Eyebrow>
              <H2>The Definitive Promerica League Minecraft</H2>
              <p className="mt-5 text-lg text-muted-foreground">
                Una liga de fútbol y roleplay dentro de Minecraft. Conoce el proyecto y solicita tu ingreso para formar parte.
              </p>
              <div className="mt-6 rounded-lg border border-gold/30 bg-background/60 p-4 text-sm">
                <p className="font-semibold text-gold">Regla de permanencia</p>
                <p className="mt-1 text-muted-foreground">Al ingresar a un proyecto debes permanecer al menos 15 días antes de poder unirte a otro.</p>
              </div>
              <a href="#solicitud" className="mt-8 inline-block rounded-md bg-gold-gradient px-6 py-3 font-semibold text-primary-foreground shadow-gold">Quiero unirme a la liga</a>
            </div>
          </div>
        </section>

        {/* Liderazgo */}
        <section id="liderazgo" className="mx-auto max-w-7xl scroll-mt-20 px-4 py-20 sm:px-6">
          <Eyebrow>Equipo directivo</Eyebrow>
          <H2>Liderazgo</H2>
          <div className="mt-10 grid gap-6 sm:grid-cols-3">
            {LEADERS.map((l) => (
              <article key={l.name} className={`rounded-xl border bg-card p-6 text-center ${l.founder ? "border-gold/60 shadow-gold" : "border-border"}`}>
                {l.founder ? (
                  <img src={assets.founder} alt="" width={96} height={96} loading="lazy" className="mx-auto h-24 w-24 rounded-full border-2 border-gold object-cover object-top [image-rendering:pixelated]" />
                ) : l.name === "Donovan" ? (
                  <img src={assets.donovan} alt="Personaje pixelado de Donovan, Co-CEO de Tico DEVs" width={96} height={96} loading="lazy" className="mx-auto h-24 w-24 rounded-full border-2 border-gold object-cover [image-rendering:pixelated]" />
                ) : (
                  <div className="mx-auto flex h-24 w-24 items-center justify-center rounded-full border-2 border-gold/50 bg-pitch font-display text-4xl font-bold text-gold" aria-hidden>
                    {l.name.charAt(0)}
                  </div>
                )}
                <h3 className="mt-4 font-display text-2xl font-bold uppercase">{l.name}</h3>
                <p className="mt-1 inline-flex items-center gap-1.5 text-gold"><Crown className="h-4 w-4" />{l.role}</p>
              </article>
            ))}
          </div>
        </section>

        {/* Entidades */}
        <section id="entidades" className="scroll-mt-20 border-y border-border bg-charcoal/60 py-20">
          <div className="mx-auto max-w-7xl px-4 sm:px-6">
            <Eyebrow>Patrocinadores y entidades</Eyebrow>
            <H2>Entidades relacionadas</H2>
            <div className="mt-10 grid gap-6 md:grid-cols-[1.4fr_1fr]">
              <figure className="overflow-hidden rounded-xl border border-gold/30 bg-background">
                <img src={assets.promericaUnafut} alt="Logos de Liga Promerica y UNAFUT" width={588} height={330} loading="lazy" className="w-full" />
                <figcaption className="px-4 py-3 text-sm text-muted-foreground">Liga Promerica · UNAFUT</figcaption>
              </figure>
              <div className="grid content-start gap-4">
                <div className="flex min-h-28 items-center justify-center rounded-xl border border-dashed border-border p-4 text-center text-sm text-muted-foreground">
                  Espacio reservado para futuros logos autorizados
                </div>
                <p className="text-xs text-muted-foreground">
                  Los logos se muestran como referencia de las entidades relacionadas con la temática de la liga. Su presencia no implica patrocinio, alianza ni autorización oficial salvo que se indique expresamente.
                </p>
              </div>
            </div>
          </div>
        </section>

        {/* Solicitud */}
        <section id="solicitud" className="mx-auto max-w-4xl scroll-mt-20 px-4 py-20 sm:px-6">
          <Eyebrow>Únete</Eyebrow>
          <H2>Solicitar ingreso</H2>
          <p className="mt-4 text-muted-foreground">Elige uno o varios proyectos y completa tus datos.</p>
          <div className="mt-8">
            <Suspense fallback={<div className="h-96 animate-pulse rounded-xl bg-card" />}>
              <ApplicationForm />
            </Suspense>
          </div>
        </section>

        {/* Contacto */}
        <section id="contacto" className="scroll-mt-20 border-t border-border bg-pitch-deep py-16">
          <div className="mx-auto grid max-w-7xl items-center gap-8 px-4 sm:px-6 md:grid-cols-[1fr_auto]">
            <div>
              <Eyebrow>Contacto</Eyebrow>
              <H2>Hablemos</H2>
              <p className="mt-4 max-w-xl text-muted-foreground">
                Para unirte a un proyecto, envía tu solicitud: el equipo de Tico DEVs te contactará por WhatsApp al número que indiques.
              </p>
            </div>
            <a href="#solicitud" className="inline-flex items-center gap-2 rounded-md border border-gold/50 px-6 py-3 font-semibold text-gold hover:bg-gold-soft">
              <Mail className="h-4 w-4" /> Ir al formulario
            </a>
          </div>
        </section>
      </main>

      <footer className="border-t border-gold/20 bg-background py-10">
        <div className="mx-auto flex max-w-7xl flex-col items-center justify-between gap-6 px-4 sm:flex-row sm:px-6">
          <div className="flex items-center gap-3">
            <img src={assets.ticoLogo} alt="" width={40} height={40} loading="lazy" className="h-10 w-10 rounded-full" />
            <div>
              <p className="font-display text-lg font-bold uppercase">Tico <span className="text-gold">DEVs</span></p>
              <p className="text-xs text-muted-foreground">Creamos · Desarrollamos · Conectamos</p>
            </div>
          </div>
          <p className="text-xs text-muted-foreground">© {new Date().getFullYear()} Tico DEVs. Todos los derechos reservados.</p>
          <Link to="/admin" className="inline-flex items-center gap-1.5 text-xs text-muted-foreground hover:text-gold">
            <ShieldCheck className="h-3.5 w-3.5" /> Acceso administrador
          </Link>
        </div>
      </footer>
    </div>
  );
}
