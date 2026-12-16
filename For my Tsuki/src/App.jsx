import { useEffect, useState } from 'react'
import { Canvas } from '@react-three/fiber'
import languages from './utils/languageData.json'
import { loadFonts } from './utils/fonts'
import { buildAtlas } from './utils/textAtlas'
import { buildFlower } from './utils/petalCoordinates'
import Experience from './components/Experience'
import WateringIntro from './love/WateringIntro'
import Caption from './love/Caption'
import SoundToggle from './love/SoundToggle'
import { unlockMusic, playMusic } from './audio'

// How many different languages the flower is made of (counted from the data, not typed by hand).
const LANGUAGE_COUNT = new Set(languages.map((l) => l.lang)).size

// Dev helper: ?seek=12 jumps straight into the growth and skips the watering scene.
const SKIP_INTRO = new URLSearchParams(window.location.search).has('seek')

// Sequence: "Water the flower" -> she waters it -> the flower grows, the music starts at 1:18
// and the caption "My love in N languages for my Tsuki" appears. Press R to replay.
export default function App() {
  const [data, setData] = useState(null)
  const [playId, setPlayId] = useState(0)
  const [watered, setWatered] = useState(SKIP_INTRO)
  const play = watered && !!data

  useEffect(() => {
    loadFonts().then((stacks) => {
      const atlas = buildAtlas(languages, stacks)
      const small = Math.min(window.innerWidth, window.innerHeight) < 700
      const t0 = performance.now()
      const flower = buildFlower(atlas.entries, { density: small ? 0.6 : 1 })
      console.info(`[flower] ${flower.count} sentences · ${flower.languages} languages · ${(performance.now() - t0) | 0} ms`)
      setData({ atlas, flower })
    })
    const onKey = (e) => {
      if (e.key === 'r' || e.key === 'R') {
        setWatered(false)
        setPlayId((n) => n + 1)
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [])

  // the music begins exactly when the flower starts to appear
  useEffect(() => {
    if (play) playMusic()
  }, [play, playId])

  return (
    <>
      <Canvas
        dpr={[1, 2]}
        gl={{ antialias: false, powerPreference: 'high-performance' }}
        camera={{ fov: 38, near: 0.05, far: 250, position: [3, 2, 4] }}
      >
        {data && <Experience key={playId} atlas={data.atlas} flower={data.flower} playId={playId} play={play} />}
      </Canvas>

      {!(SKIP_INTRO && playId === 0) && (
        <WateringIntro key={`intro-${playId}`} reveal={play} onTap={unlockMusic} onWatered={() => setWatered(true)} />
      )}
      {play && <Caption key={`cap-${playId}`} count={LANGUAGE_COUNT} />}
      {play && <SoundToggle />}
    </>
  )
}
