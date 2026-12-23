import * as React from "react"
import * as SliderPrimitive from "@radix-ui/react-slider"

import { cn } from "@/lib/utils"

// value-তে যতগুলো মান, ততগুলো হাতল (দামের range-এ min আর max দুটো হাতল দেখায়)
const Slider = React.forwardRef(({ className, value, defaultValue, ...props }, ref) => {
  const thumbCount = (value || defaultValue || [0]).length

  return (
    <SliderPrimitive.Root
      ref={ref}
      value={value}
      defaultValue={defaultValue}
      className={cn("relative flex w-full touch-none select-none items-center", className)}
      {...props}>
      <SliderPrimitive.Track
        className="relative h-1.5 w-full grow overflow-hidden rounded-full bg-gray-200">
        <SliderPrimitive.Range className="absolute h-full bg-[#00684a]" />
      </SliderPrimitive.Track>
      {Array.from({ length: thumbCount }, (_, i) => (
        <SliderPrimitive.Thumb
          key={i}
          className="block size-4 rounded-full border-2 border-[#00684a] bg-white shadow cursor-grab active:cursor-grabbing transition-[box-shadow] hover:ring-4 hover:ring-[#00684a]/15 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-[#00684a]/25 disabled:pointer-events-none disabled:opacity-50" />
      ))}
    </SliderPrimitive.Root>
  )
})
Slider.displayName = SliderPrimitive.Root.displayName

export { Slider }
