import { memo } from "react"
import { cn } from "@/lib/utils"

interface JogosStatsSummaryProps {
  total: number
  live: number
  upcoming: number
  finished: number
}

export const JogosStatsSummary = memo(function JogosStatsSummary({
  total,
  live,
  upcoming,
  finished,
}: JogosStatsSummaryProps) {
  const tiles = [
    { label: "Total", value: total, tone: "text-foreground" },
    { label: "Ao vivo", value: live, tone: "text-live", highlight: live > 0 },
    { label: "Em breve", value: upcoming, tone: "text-foreground" },
    { label: "Fim", value: finished, tone: "text-foreground" },
  ] as const

  return (
    <div className="surface-strong grid grid-cols-4 gap-1 p-2 text-center">
      {tiles.map((tile) => (
        <div
          key={tile.label}
          className={cn(
            "rounded-2xl px-1 py-2.5",
            "highlight" in tile && tile.highlight && "bg-live/[0.08] ring-1 ring-live/20"
          )}
        >
          <div className={cn("tabular text-xl font-black leading-none", tile.tone)}>
            {tile.value}
          </div>
          <div className="mt-1 text-[9px] font-black uppercase tracking-[0.12em] text-muted-foreground">
            {tile.label}
          </div>
        </div>
      ))}
    </div>
  )
})
