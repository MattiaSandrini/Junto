import { useEffect, useRef, useState } from 'react'
import { useFrame, useThree } from '@react-three/fiber'
import { Vector3 } from 'three'
import { transformPoint, type Mat4, type Vec3 } from '../domain/math'

export interface FrameLabelItem {
  key: string
  text: string
  world: Mat4
  offset: Vec3
  selected: boolean
  invalid: boolean
  reference?: boolean
  implicit?: boolean
}

const point = new Vector3()

/**
 * Screen-space frame labels rendered in a single DOM layer (pointer-events
 * none) and repositioned every frame by projecting each frame's world pose.
 * Keeping one layer avoids one hidden React root per label and guarantees the
 * selected frame label is never lost.
 */
export function FrameLabels({ labels }: { labels: FrameLabelItem[] }) {
  const camera = useThree((s) => s.camera)
  const size = useThree((s) => s.size)
  const gl = useThree((s) => s.gl)
  const [container, setContainer] = useState<HTMLDivElement | null>(null)
  const elementsRef = useRef(new Map<string, HTMLDivElement>())

  useEffect(() => {
    const parent = gl.domElement.parentNode
    if (!parent) return
    const el = document.createElement('div')
    el.className = 'frame-labels-layer'
    parent.appendChild(el)
    setContainer(el)
    return () => {
      el.remove()
      elementsRef.current.clear()
      setContainer(null)
    }
  }, [gl])

  useEffect(() => {
    if (!container) return
    const map = elementsRef.current
    const wanted = new Set(labels.map((l) => l.key))
    for (const [key, el] of map) {
      if (!wanted.has(key)) {
        el.remove()
        map.delete(key)
      }
    }
    for (const item of labels) {
      let el = map.get(item.key)
      if (!el) {
        el = document.createElement('div')
        map.set(item.key, el)
        container.appendChild(el)
      }
      const cls = [
        'frame-label',
        item.selected ? 'selected' : '',
        item.invalid ? 'invalid' : '',
        item.reference ? 'reference' : '',
        item.implicit ? 'implicit' : '',
      ]
        .filter(Boolean)
        .join(' ')
      el.className = cls
      el.textContent = ''
      const text = document.createElement('span')
      text.className = 'frame-label-text'
      const parts = /^F(?:_([A-Za-z]+)|([₀₁₂₃₄₅₆₇₈₉]+))$/.exec(item.text)
      if (parts) {
        text.append('F')
        const sub = document.createElement('sub')
        sub.textContent =
          parts[1] ??
          parts[2].replace(/[₀-₉]/g, (d) =>
            String('₀₁₂₃₄₅₆₇₈₉'.indexOf(d)),
          )
        text.append(sub)
      } else {
        text.textContent = item.text
      }
      el.append(text)
      if (item.invalid) {
        const warn = document.createElement('span')
        warn.className = 'frame-warn'
        warn.textContent = '!'
        el.appendChild(warn)
      }
    }
  }, [labels, container])

  useFrame(() => {
    const map = elementsRef.current
    for (const item of labels) {
      const el = map.get(item.key)
      if (!el) continue
      const p = transformPoint(item.world, item.offset)
      // Robot space is z-up; the scene wraps everything in a -90° X rotation.
      point.set(p[0], p[2], -p[1])
      point.project(camera)
      const visible = point.z >= -1 && point.z <= 1
      el.style.display = visible ? 'inline-flex' : 'none'
      if (!visible) continue
      const x = (point.x * 0.5 + 0.5) * size.width
      const y = (-point.y * 0.5 + 0.5) * size.height
      el.style.transform = `translate3d(${x.toFixed(1)}px, ${y.toFixed(1)}px, 0) translate(-50%, -50%)`
      el.style.zIndex = String(Math.round((1 - point.z) * 1000))
    }
  })

  return null
}
