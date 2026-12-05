"use client"

import { useState } from "react"
import Image from "next/image"
import { cn } from "@/lib/utils"

interface PlayerAvatarProps {
  /** Nome do jogador — a inicial é o fallback quando não há foto. */
  name: string
  /** Foto enviada pela API (`TopScorer.photo`); pode vir vazia. */
  photo?: string | null
  /** Número da camisa, quando a fonte informa — vira selo no avatar. */
  number?: number | null
  size?: number
  className?: string
}

/**
 * Avatar de jogador, compartilhado entre Artilharia e Lances da partida.
 *
 * Foto real só quando a API envia (`photo`): a fonte nem sempre envia a
 * foto, e nenhuma foto é buscada em outra fonte. Sem foto, o fallback é
 * a inicial do nome sobre gradiente azul-marinho com anel dourado, no
 * estilo premium do app — nunca uma foto inventada.
 */
export function PlayerAvatar({
  name,
  photo,
  number,
  size = 44,
  className,
}: PlayerAvatarProps) {
  const [error, setImageError] = useState(false)
  const initial = name.trim().charAt(0).toUpperCase() || "⚽"
  const badgeSize = Math.max(14, Math.round(size * 0.42))

  const numberBadge =
    number != null ? (
      <span
        style={{ width: badgeSize, height: badgeSize, fontSize: Math.max(8, badgeSize - 6) }}
        className="tabular absolute -bottom-0.5 -right-0.5 z-10 flex items-center justify-center rounded-full border border-primary/60 bg-card font-black text-primary shadow-sm"
        title={`Camisa ${number}`}
        aria-label={`Camisa ${number}`}
      >
        {number}
      </span>
    ) : null

  if (!photo || error) {
    return (
      <span
        style={{ width: size, height: size }}
        className={cn("relative flex-shrink-0", className)}
        role="img"
        aria-label={`Foto de ${name} indisponível`}
      >
        <span
          style={{ width: size, height: size, fontSize: size * 0.36 }}
          className="flex items-center justify-center rounded-full bg-[radial-gradient(120%_120%_at_20%_0%,#1e40af_0%,#0b1530_55%,#050914_100%)] font-black text-primary ring-1 ring-primary/60"
          aria-hidden="true"
        >
          {initial}
        </span>
        {numberBadge}
      </span>
    )
  }

  return (
    <span
      style={{ width: size, height: size }}
      className={cn("relative flex-shrink-0", className)}
    >
      <Image
        src={photo}
        alt={`Foto de ${name}`}
        width={size}
        height={size}
        className="rounded-full bg-muted object-cover ring-2 ring-primary/70"
        onError={() => setImageError(true)}
        unoptimized
      />
      {numberBadge}
    </span>
  )
}
