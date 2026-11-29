// Bộ tổng hợp Âm thanh (SFX) & Nhạc nền Chiptune (BGM) bằng Web Audio API — 0 KB file ngoài.
let ctx = null
const MUTE_KEY = 'ecochibi_sound_muted'

let muted = false
try {
  muted = localStorage.getItem(MUTE_KEY) === '1'
} catch {
  muted = false
}

const listeners = new Set()

function getCtx() {
  if (typeof window === 'undefined') return null
  const AudioCtx = window.AudioContext || window.webkitAudioContext
  if (!AudioCtx) return null
  ctx ||= new AudioCtx()
  if (ctx.state === 'suspended') {
    ctx.resume().catch(() => {})
  }
  return ctx
}

function tone(freq, dur = 0.12, type = 'sine', vol = 0.08, when = 0, endFreq = null) {
  if (muted) return
  try {
    const audio = getCtx()
    if (!audio) return
    const t = audio.currentTime + when
    const osc = audio.createOscillator()
    const gain = audio.createGain()
    osc.type = type
    osc.frequency.setValueAtTime(freq, t)
    if (endFreq) {
      osc.frequency.exponentialRampToValueAtTime(Math.max(20, endFreq), t + dur)
    }
    gain.gain.setValueAtTime(Math.max(0.0001, vol), t)
    gain.gain.exponentialRampToValueAtTime(0.0001, t + dur)
    osc.connect(gain).connect(audio.destination)
    osc.start(t)
    osc.stop(t + dur + 0.01)
  } catch {
    /* Trình duyệt không hỗ trợ âm thanh — bỏ qua */
  }
}

// Bảng tần số nốt nhạc (Hz)
const N = {
  C3: 130.81, D3: 146.83, E3: 164.81, F3: 174.61, G3: 196.0, A3: 220.0, B3: 246.94,
  C4: 261.63, D4: 293.66, E4: 329.63, F4: 349.23, G4: 392.0, A4: 440.0, B4: 493.88,
  C5: 523.25, D5: 587.33, E5: 659.25, F5: 698.46, G5: 783.99, A5: 880.0, B5: 987.77,
  C6: 1046.5,
}

// 3 giai điệu nhạc nền vui nhộn riêng cho 3 Mini-game
const BGM_THEMES = {
  // Game 1: Thùng Rác Thông Thái — Vui nhộn, nảy tưng tưng
  trash: {
    stepMs: 185,
    melody: [
      N.C5, N.E5, N.G5, N.E5, N.F5, N.A5, N.G5, 0,
      N.E5, N.G5, N.C6, N.G5, N.A5, N.F5, N.D5, N.G5,
      N.C5, N.E5, N.G5, N.E5, N.A5, N.G5, N.E5, N.C5,
      N.D5, N.F5, N.E5, N.D5, N.C5, 0, N.G4, 0,
    ],
    bass: [
      N.C3, 0, N.G3, 0, N.F3, 0, N.G3, 0,
      N.C3, 0, N.E3, 0, N.F3, 0, N.G3, 0,
      N.C3, 0, N.G3, 0, N.A3, 0, N.E3, 0,
      N.F3, 0, N.G3, 0, N.C3, N.G3, N.C3, 0,
    ],
  },
  // Game 2: Biệt Đội Tiết Kiệm — Tiết tấu tuần tra nhanh, khỏe khoắn
  energy: {
    stepMs: 165,
    melody: [
      N.G4, N.C5, N.D5, N.E5, N.G5, N.E5, N.C5, 0,
      N.A4, N.C5, N.D5, N.F5, N.E5, N.D5, N.C5, 0,
      N.G4, N.C5, N.E5, N.G5, N.A5, N.G5, N.E5, N.C5,
      N.D5, N.E5, N.F5, N.D5, N.C5, N.G4, N.C5, 0,
    ],
    bass: [
      N.C3, N.C3, N.G3, N.G3, N.C3, N.C3, N.G3, 0,
      N.F3, N.F3, N.C3, N.C3, N.G3, N.G3, N.C3, 0,
      N.C3, N.E3, N.G3, N.E3, N.F3, N.A3, N.G3, N.E3,
      N.D3, N.F3, N.G3, N.B3, N.C3, 0, N.C3, 0,
    ],
  },
  // Game 3: Bước Chân Xanh — Dạo phố buổi sáng tươi sáng, rộn ràng
  walk: {
    stepMs: 175,
    melody: [
      N.E5, N.G5, N.A5, N.G5, N.E5, N.C5, N.D5, 0,
      N.E5, N.G5, N.A5, N.C6, N.B5, N.A5, N.G5, 0,
      N.A5, N.C6, N.G5, N.E5, N.F5, N.A5, N.E5, N.C5,
      N.D5, N.E5, N.F5, N.G5, N.E5, N.D5, N.C5, 0,
    ],
    bass: [
      N.C3, 0, N.E3, 0, N.G3, 0, N.E3, 0,
      N.C3, 0, N.A3, 0, N.D3, 0, N.G3, 0,
      N.F3, 0, N.C3, 0, N.D3, 0, N.A3, 0,
      N.G3, 0, N.D3, 0, N.C3, N.G3, N.C3, 0,
    ],
  },
}

let bgmTimer = null
let bgmThemeKey = null
let bgmStep = 0
let bgmFast = false

function scheduleBgmTick() {
  if (!bgmThemeKey) return
  const theme = BGM_THEMES[bgmThemeKey] || BGM_THEMES.trash
  const interval = bgmFast ? Math.round(theme.stepMs * 0.78) : theme.stepMs

  if (!muted) {
    const mNote = theme.melody[bgmStep % theme.melody.length]
    const bNote = theme.bass[bgmStep % theme.bass.length]
    if (mNote > 0) {
      tone(mNote, (interval / 1000) * 0.82, 'triangle', 0.032, 0)
    }
    if (bNote > 0) {
      tone(bNote, (interval / 1000) * 0.9, 'sine', 0.028, 0)
    }
  }

  bgmStep = (bgmStep + 1) % theme.melody.length
  bgmTimer = setTimeout(scheduleBgmTick, interval)
}

export const bgm = {
  start(themeKey = 'trash') {
    this.stop()
    bgmThemeKey = themeKey
    bgmStep = 0
    bgmFast = false
    scheduleBgmTick()
  },
  setFast(isFast) {
    bgmFast = Boolean(isFast)
  },
  stop() {
    bgmThemeKey = null
    bgmFast = false
    if (bgmTimer) {
      clearTimeout(bgmTimer)
      bgmTimer = null
    }
  },
}

export function isSoundMuted() {
  return muted
}

export function toggleSoundMute() {
  muted = !muted
  try {
    localStorage.setItem(MUTE_KEY, muted ? '1' : '0')
  } catch {
    /* ignore */
  }
  if (!muted) {
    tone(660, 0.08, 'triangle', 0.06, 0)
    tone(880, 0.12, 'triangle', 0.06, 0.07)
  }
  listeners.forEach((fn) => fn(muted))
  return muted
}

export function subscribeSoundMute(fn) {
  listeners.add(fn)
  return () => listeners.delete(fn)
}

export const sfx = {
  tap: () => tone(880, 0.05, 'sine', 0.045),

  // Tiếng nhặt rác trên vỉa hè (nảy lên tươi vui)
  pickup: () => {
    tone(587, 0.07, 'triangle', 0.06, 0, 880)
    tone(880, 0.09, 'triangle', 0.065, 0.06, 1174)
  },

  // Tiếng thùng rác nhai "Nham nham!" + cao độ tăng theo chuỗi combo
  chomp: (streak = 1) => {
    const mult = Math.min(1.5, 1 + Math.max(0, streak - 1) * 0.07)
    tone(320 * mult, 0.07, 'sine', 0.07, 0, 540 * mult)
    tone(587 * mult, 0.1, 'triangle', 0.08, 0.06)
    tone(880 * mult, 0.15, 'triangle', 0.085, 0.12)
  },

  // Tiếng bật/tắt công tắc điện - khóa vòi nước
  switchOff: (streak = 1) => {
    const mult = Math.min(1.5, 1 + Math.max(0, streak - 1) * 0.07)
    tone(1200, 0.03, 'square', 0.035, 0, 400)
    tone(659 * mult, 0.09, 'triangle', 0.075, 0.03)
    tone(987 * mult, 0.14, 'triangle', 0.08, 0.1)
  },

  // Tiếng ăn điểm cơ bản (hỗ trợ truyền streak để tăng cao độ)
  correct: (streak = 1) => {
    const mult = Math.min(1.45, 1 + Math.max(0, streak - 1) * 0.06)
    tone(660 * mult, 0.1, 'triangle', 0.08)
    tone(990 * mult, 0.16, 'triangle', 0.085, 0.08)
  },

  // Tiếng sai / tắt nhầm
  wrong: () => {
    tone(240, 0.14, 'sawtooth', 0.045, 0, 170)
    tone(170, 0.22, 'sawtooth', 0.045, 0.12, 120)
  },

  // Tiếng trượt vũng nước "Bõm!"
  splash: () => {
    tone(420, 0.09, 'sine', 0.06, 0, 160)
    tone(220, 0.18, 'triangle', 0.055, 0.07, 340)
  },

  // Tiếng mở khóa màn nâng cao / về tới cổng trường
  unlock: () => {
    ;[523.25, 659.25, 783.99, 1046.5].forEach((f, i) =>
      tone(f, 0.14, 'triangle', 0.075, i * 0.07),
    )
  },

  // Tiếng đồng hồ đếm ngược 10 giây cuối
  tick: () => tone(1046.5, 0.035, 'sine', 0.03),

  // Tiếng chiến thắng kết thúc màn chơi
  win: () => {
    ;[523.25, 659.25, 783.99, 1046.5, 987.77, 1046.5].forEach((f, i) =>
      tone(f, i === 5 ? 0.32 : 0.16, 'triangle', 0.085, i * 0.1),
    )
  },
}
