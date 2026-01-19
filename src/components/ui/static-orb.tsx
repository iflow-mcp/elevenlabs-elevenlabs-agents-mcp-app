import { cn } from "@/lib/utils"

interface StaticOrbProps {
  colors?: [string, string]
  animated?: boolean
  className?: string
}

export function StaticOrb({
  colors = ["#8B4332", "#CC785C"],
  animated = false,
  className,
}: StaticOrbProps) {
  return (
    <div
      className={cn(
        "relative h-full w-full rounded-full overflow-hidden",
        animated && "animate-pulse",
        className
      )}
      style={{
        background: `
          radial-gradient(
            circle at 35% 35%,
            rgba(255,255,255,0.9) 0%,
            ${colors[0]} 20%,
            ${colors[1]} 60%,
            rgba(0,0,0,0.15) 100%
          )
        `,
        boxShadow: `
          inset 0 -4px 8px rgba(0,0,0,0.15),
          inset 0 4px 8px rgba(255,255,255,0.3)
        `,
      }}
    >
      <div
        className="absolute inset-0 rounded-full"
        style={{
          background: `
            radial-gradient(
              ellipse 60% 40% at 30% 25%,
              rgba(255,255,255,0.6) 0%,
              transparent 70%
            )
          `,
        }}
      />
    </div>
  )
}
