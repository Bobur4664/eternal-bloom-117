import { useEffect, useState } from 'react'

// "My love in 117 languages — for my Tsuki"
// The number is counted from languageData.json in App.jsx and counts up while the flower starts to grow.
export default function Caption({ count }) {
  const [n, setN] = useState(0)
  useEffect(() => {
    const t0 = performance.now() + 1700
    let raf
    const tick = (now) => {
      const k = clamp((now - t0) / 5200)
      setN(Math.round(count * (1 - Math.pow(1 - k, 3))))
      if (k < 1) raf = requestAnimationFrame(tick)
    }
    raf = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(raf)
  }, [count])

  return (
    <div className="caption" aria-live="polite">
      <div className="caption-main">
        My love in <span className="caption-count">{n}</span> languages
      </div>
      <div className="caption-for">for my Tsuki</div>
    </div>
  )
}

const clamp = (x) => Math.min(1, Math.max(0, x))
