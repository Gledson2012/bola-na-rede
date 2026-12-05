"use client"

import { useCallback, useEffect, useRef, useState } from "react"
import Image from "next/image"
import Link from "next/link"
import { ChevronLeft, ChevronRight, Medal, Newspaper, Radio, Target, X } from "lucide-react"
import type { StoryItem, StoryKind } from "@/components/futebol/stories"
import { cn } from "@/lib/utils"

/**
 * Stories no topo da Home (inspirado no Zunoscore).
 *
 * Bolhas tocáveis com o conteúdo real do dia; ao tocar, abre o
 * visualizador em tela cheia estilo story: avança sozinho a cada 6 s
 * (ou com toque/teclado), mostra a barra de progresso de cada story e
 * tem link para o conteúdo original. Stories sem conteúdo real nem
 * chegam aqui — `buildStories` só monta os que têm dado.
 */

const STORY_DURATION_MS = 6000

const KIND_ICON: Record<StoryKind, typeof Newspaper> = {
  news: Newspaper,
  match: Radio,
  scorer: Medal,
  tip: Target,
}

const KIND_TONE: Record<StoryKind, string> = {
  news: "bg-sky-500/15 text-sky-400",
  match: "bg-live/15 text-live",
  scorer: "bg-warning/15 text-warning",
  tip: "bg-primary/15 text-primary",
}

function StoryBubbleIcon({ story }: { story: StoryItem }) {
  const Icon = KIND_ICON[story.kind]
  if (story.image) {
    return (
      <span className="relative block h-14 w-14 overflow-hidden rounded-full">
        <Image
          src={story.image}
          alt=""
          fill
          sizes="56px"
          className="object-cover"
          unoptimized
        />
      </span>
    )
  }
  return (
    <span
      className={cn(
        "flex h-14 w-14 items-center justify-center rounded-full",
        KIND_TONE[story.kind]
      )}
      aria-hidden="true"
    >
      <Icon className="h-6 w-6" />
    </span>
  )
}

export function Stories({ stories }: { stories: StoryItem[] }) {
  const [openIndex, setOpenIndex] = useState<number | null>(null)
  const [reducedMotion, setReducedMotion] = useState(false)
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null)

  const close = useCallback(() => setOpenIndex(null), [])
  const openStoryAt = useCallback((index: number) => {
    // Lê a preferência de movimento ao abrir (não num efeito, para o
    // lint não reclamar de setState síncrono dentro de efeito).
    setReducedMotion(
      typeof window !== "undefined" &&
        window.matchMedia("(prefers-reduced-motion: reduce)").matches
    )
    setOpenIndex(index)
  }, [])
  const goNext = useCallback(() => {
    setOpenIndex((current) => {
      if (current === null) return null
      return current + 1 >= stories.length ? null : current + 1
    })
  }, [stories.length])
  const goPrev = useCallback(() => {
    setOpenIndex((current) => {
      if (current === null || current === 0) return current
      return current - 1
    })
  }, [])

  // Trava a rolagem da página enquanto o visualizador está aberto.
  useEffect(() => {
    if (openIndex === null) return
    const original = document.body.style.overflow
    document.body.style.overflow = "hidden"
    return () => {
      document.body.style.overflow = original
    }
  }, [openIndex])

  // Teclado: Esc fecha, setas avançam/voltam.
  useEffect(() => {
    if (openIndex === null) return
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") close()
      if (event.key === "ArrowRight") goNext()
      if (event.key === "ArrowLeft") goPrev()
    }
    window.addEventListener("keydown", onKeyDown)
    return () => window.removeEventListener("keydown", onKeyDown)
  }, [openIndex, close, goNext, goPrev])

  // Avanço automático a cada 6 s — desligado para quem pediu menos
  // movimento no sistema (preferência lida ao abrir o story).
  useEffect(() => {
    if (openIndex === null || reducedMotion) return
    timerRef.current = setTimeout(goNext, STORY_DURATION_MS)
    return () => {
      if (timerRef.current) clearTimeout(timerRef.current)
    }
  }, [openIndex, reducedMotion, goNext])

  if (stories.length === 0) return null

  const openStory = openIndex !== null ? stories[openIndex] : null

  return (
    <>
      <div
        role="list"
        aria-label="Stories do dia"
        className="anim-fade-up -mx-1 flex gap-3 overflow-x-auto px-1 pb-1 scrollbar-hide"
        style={{ animationDelay: "30ms" }}
      >
        {stories.map((story, index) => (
          <button
            key={story.id}
            type="button"
            role="listitem"
            onClick={() => openStoryAt(index)}
            aria-label={`Abrir story: ${story.label} — ${story.title}`}
            className="press flex w-20 shrink-0 flex-col items-center gap-1.5"
          >
            <span className="rounded-full bg-gradient-to-tr from-primary via-amber-400 to-primary p-[2.5px]">
              <span className="block rounded-full bg-background p-[2.5px]">
                <StoryBubbleIcon story={story} />
              </span>
            </span>
            <span className="line-clamp-2 w-full text-center text-[9.5px] font-bold leading-tight text-foreground">
              {story.label}
            </span>
          </button>
        ))}
      </div>

      {openStory && openIndex !== null && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={`Story: ${openStory.label} — ${openStory.title}`}
          className="fixed inset-0 z-[70] flex justify-center bg-black/95 text-white"
        >
          <div className="relative flex h-dvh w-full max-w-md flex-col overflow-hidden">
            {/* Barra de progresso */}
            <div className="absolute left-0 right-0 top-0 z-30 flex gap-1 px-3 pt-3">
              {stories.map((story, index) => (
                <span
                  key={story.id}
                  className="h-1 flex-1 overflow-hidden rounded-full bg-white/25"
                >
                  <span
                    className={cn(
                      "block h-full rounded-full bg-primary",
                      index < openIndex && "w-full",
                      index === openIndex &&
                        !reducedMotion &&
                        "story-progress",
                      index === openIndex && reducedMotion && "w-full",
                      index > openIndex && "w-0"
                    )}
                  />
                </span>
              ))}
            </div>

            <button
              type="button"
              onClick={close}
              aria-label="Fechar stories"
              className="absolute right-3 top-7 z-30 flex h-9 w-9 items-center justify-center rounded-full bg-black/50 text-white backdrop-blur-md transition-colors hover:bg-black/70"
            >
              <X className="h-4 w-4" />
            </button>

            {/* Zonas de toque: esquerda volta, direita avança */}
            <button
              type="button"
              onClick={goPrev}
              aria-label="Story anterior"
              className="absolute bottom-28 left-0 top-16 z-10 w-1/3"
            />
            <button
              type="button"
              onClick={goNext}
              aria-label="Próximo story"
              className="absolute bottom-28 right-0 top-16 z-10 w-2/3"
            />

            {/* Conteúdo do story */}
            <div className="relative flex flex-1 flex-col justify-end">
              {openStory.image ? (
                <>
                  <div className="absolute inset-0">
                    <Image
                      src={openStory.image}
                      alt=""
                      fill
                      className="object-cover"
                      unoptimized
                    />
                  </div>
                  <div className="absolute inset-0 bg-gradient-to-t from-black/95 via-black/45 to-black/20" />
                </>
              ) : (
                <div className="hero-pitch absolute inset-0" />
              )}

              <div className="relative z-20 space-y-3 p-5 pb-24">
                <span className="inline-flex items-center gap-1.5 rounded-full border border-amber-400/40 bg-amber-400/10 px-2.5 py-1 text-[10px] font-black uppercase tracking-wider text-amber-300 backdrop-blur-md">
                  {(() => {
                    const Icon = KIND_ICON[openStory.kind]
                    return <Icon className="h-3 w-3" />
                  })()}
                  <span>{openStory.label}</span>
                </span>
                <h2 className="text-2xl font-black leading-tight tracking-tight">
                  {openStory.title}
                </h2>
                <p className="text-sm font-medium leading-relaxed text-white/80">
                  {openStory.subtitle}
                </p>
              </div>
            </div>

            {/* Rodapé: avançar e ir ao conteúdo original */}
            <div className="relative z-20 flex items-center gap-2 border-t border-white/10 bg-black/60 p-4 backdrop-blur-md">
              <button
                type="button"
                onClick={goPrev}
                disabled={openIndex === 0}
                aria-label="Story anterior"
                className="flex h-10 w-10 items-center justify-center rounded-full border border-white/15 text-white/80 transition-colors hover:bg-white/10 disabled:opacity-30"
              >
                <ChevronLeft className="h-4 w-4" />
              </button>
              {openStory.external ? (
                <a
                  href={openStory.href}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="flex h-11 flex-1 items-center justify-center rounded-full bg-primary text-sm font-black text-primary-foreground transition-colors hover:bg-primary/90"
                >
                  {openStory.actionLabel}
                </a>
              ) : (
                <Link
                  href={openStory.href}
                  onClick={close}
                  className="flex h-11 flex-1 items-center justify-center rounded-full bg-primary text-sm font-black text-primary-foreground transition-colors hover:bg-primary/90"
                >
                  {openStory.actionLabel}
                </Link>
              )}
              <button
                type="button"
                onClick={goNext}
                aria-label="Próximo story"
                className="flex h-10 w-10 items-center justify-center rounded-full border border-white/15 text-white/80 transition-colors hover:bg-white/10"
              >
                <ChevronRight className="h-4 w-4" />
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  )
}
