"use client"

import Link from "next/link"
import { usePathname } from "next/navigation"
import { BarChart3, Users, Trophy, Newspaper, Heart, LayoutGrid } from "lucide-react"
import { cn } from "@/lib/utils"
import { useLiveMatches } from "@/lib/queries"
import { SoccerBallIcon } from "@/components/icons/soccer-ball"

type NavItem = {
  href: string
  label: string
  icon: React.ElementType
  live?: boolean
}

const navItems: NavItem[] = [
  { href: "/", label: "Início", icon: LayoutGrid },
  { href: "/jogos", label: "Jogos", icon: SoccerBallIcon, live: true },
  { href: "/analise", label: "Análise", icon: BarChart3 },
  { href: "/times", label: "Times", icon: Users },
  { href: "/classificacao", label: "Tabela", icon: Trophy },
  { href: "/noticias", label: "Notícias", icon: Newspaper },
  { href: "/favoritos", label: "Favoritos", icon: Heart },
]

export function BottomNav() {
  const pathname = usePathname()
  const { data: liveMatches = [] } = useLiveMatches()
  const liveCount = liveMatches.length

  return (
    <div className="pointer-events-none fixed inset-x-0 bottom-0 z-40">
      <nav
        aria-label="Navegação principal"
        className="pointer-events-auto mx-auto w-full max-w-lg px-3 pb-[max(0.75rem,env(safe-area-inset-bottom))]"
      >
        <div className="flex items-center gap-0.5 rounded-3xl border border-border/70 bg-background/90 p-1.5 shadow-lift backdrop-blur-xl">
          {navItems.map((item) => {
            const isJogos = item.href === "/jogos"
            const isActive = item.href === "/"
              ? pathname === "/"
              : isJogos
                ? pathname.startsWith("/jogos")
                : pathname === item.href || pathname.startsWith(`${item.href}/`)
            const Icon = item.icon

            return (
              <Link
                key={item.href}
                href={item.href}
                aria-current={isActive ? "page" : undefined}
                className={cn(
                  "press relative flex flex-1 flex-col items-center justify-center gap-1 rounded-2xl px-0.5 py-2.5 text-[10px] font-black transition-all",
                  isActive
                    ? "bg-primary text-primary-foreground shadow-md"
                    : "text-muted-foreground hover:bg-muted/70 hover:text-foreground"
                )}
              >
                <span className="relative">
                  <Icon className="h-5 w-5" />
                  {item.live && liveCount > 0 && (
                    <span className="live-ring absolute -right-1.5 -top-1 flex h-3.5 min-w-3.5 items-center justify-center rounded-full bg-live px-1 text-[7px] font-black leading-none text-white ring-2 ring-background">
                      {liveCount > 9 ? "9+" : liveCount}
                    </span>
                  )}
                </span>
                <span className="leading-none">{item.label}</span>
                {isActive && (
                  <span className="absolute -bottom-0.5 h-1 w-1 rounded-full bg-primary-foreground/80" aria-hidden="true" />
                )}
              </Link>
            )
          })}
        </div>
      </nav>
    </div>
  )
}
