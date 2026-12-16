import { useState } from 'react'
import { isMuted, setMuted } from '../audio'

export default function SoundToggle() {
  const [off, setOff] = useState(isMuted())
  const toggle = () => {
    setMuted(!off)
    setOff(!off)
  }
  return (
    <button className="sound" onClick={toggle} aria-label={off ? 'Turn the music on' : 'Turn the music off'}>
      <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round">
        <path d="M4 9.5v5h3.6L12 18.5v-13L7.6 9.5H4z" />
        {off ? <path d="M16 9.5l5 5M21 9.5l-5 5" /> : <path d="M15.5 9a4.2 4.2 0 0 1 0 6M18 6.5a7.6 7.6 0 0 1 0 11" />}
      </svg>
    </button>
  )
}
