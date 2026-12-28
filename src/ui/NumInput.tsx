import { useRef, useState } from 'react'
import { fmt } from './format'

export function NumInput({
  value,
  onChange,
  step = 0.05,
  min,
  max,
  ariaLabel,
}: {
  value: number
  onChange: (value: number) => void
  step?: number
  min?: number
  max?: number
  ariaLabel?: string
}) {
  const clamp = (n: number) => {
    let v = n
    if (min !== undefined) v = Math.max(min, v)
    if (max !== undefined) v = Math.min(max, v)
    return v
  }

  const [text, setText] = useState(fmt(value))
  const lastProp = useRef(value)
  if (lastProp.current !== value) {
    lastProp.current = value
    setText(fmt(value))
  }
  return (
    <input
      className="num"
      type="number"
      aria-label={ariaLabel}
      step={step}
      value={text}
      onChange={(e) => {
        const t = e.target.value
        const n = Number(t)
        const inRange = t.trim() !== '' && Number.isFinite(n)
        const clamped = inRange ? clamp(n) : n
        setText(inRange && clamped !== n ? fmt(clamped) : t)
        if (inRange) onChange(clamped)
      }}
      onBlur={() => setText(fmt(value))}
      onKeyDown={(e) => {
        if (e.key === 'Enter') (e.target as HTMLInputElement).blur()
      }}
    />
  )
}
