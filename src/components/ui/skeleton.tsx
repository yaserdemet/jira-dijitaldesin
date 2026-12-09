import * as React from "react"
import { cn } from "@/lib/utils"

// Veri gelene kadar içeriğin yerini tutan soluk blok. Hareket azaltma tercihinde titreşmez.
function Skeleton({ className, ...props }: React.ComponentProps<"div">) {
  return (
    <div
      data-slot="skeleton"
      aria-hidden="true"
      className={cn("rounded-md bg-foreground/10 motion-safe:animate-pulse", className)}
      {...props}
    />
  )
}

export { Skeleton }
