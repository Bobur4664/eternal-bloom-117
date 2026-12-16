import musicSrc from './assets/angel-from-1m18s.mp3'

const START_OFFSET = 60 // +60 секунд к 1:18 = старт ровно с 2:18 оригинальной песни
const TARGET_VOLUME = 0.85
const audio = new Audio()
audio.preload = 'auto'
audio.volume = 0

// Зацикливание с нужной секунды (2:18)
audio.addEventListener('ended', () => {
  audio.currentTime = START_OFFSET
  audio.play()
})

;(async () => {
  let url = musicSrc
  if (musicSrc.startsWith('data:')) {
    try {
      url = URL.createObjectURL(await (await fetch(musicSrc)).blob())
    } catch (e) {
      /* fall back to the data: URL */
    }
  }
  audio.src = url
  audio.load()
})()

let unlocked = false
let started = false
let fade = null

/** Call inside the first tap / click: lets iOS & Safari play the music later without a new gesture. */
export function unlockMusic() {
  if (unlocked) return
  unlocked = true
  audio.muted = true
  const p = audio.play()
  if (p && p.then) {
    p.then(() => {
      if (!started) {
        audio.pause()
        audio.currentTime = START_OFFSET
      }
      audio.muted = muted
    }).catch(() => {
      unlocked = false
      audio.muted = muted
    })
  }
}

let muted = false
export const isMuted = () => muted
export function setMuted(m) {
  muted = m
  audio.muted = m
}

/** Starts the song (from 2:18) with a slow fade-in. Safe to call more than once. */
export function playMusic() {
  if (started && !audio.paused) return
  started = true
  audio.muted = muted
  if (audio.paused) {
    audio.volume = 0
    if (audio.currentTime < START_OFFSET) {
      audio.currentTime = START_OFFSET
    }
  }
  const go = audio.play()
  if (go && go.catch) {
    go.catch(() => {
      started = false
      const retry = () => {
        window.removeEventListener('pointerdown', retry)
        playMusic()
      }
      window.addEventListener('pointerdown', retry)
    })
  }
  clearInterval(fade)
  const t0 = performance.now()
  fade = setInterval(() => {
    const k = Math.min(1, (performance.now() - t0) / 4000)
    audio.volume = TARGET_VOLUME * k * k * (3 - 2 * k)
    if (k >= 1) clearInterval(fade)
  }, 50)
}
