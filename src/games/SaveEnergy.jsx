import { useEffect, useReducer, useRef, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { usePlayer } from '../context/PlayerContext'
import { batDauGame, nopKetQuaGame, MAX_REWARD_PER_ROUND } from '../services/gameService'
import { getLevel } from '../utils/levels'
import { bgm, isSoundMuted, sfx, subscribeSoundMute, toggleSoundMute } from '../utils/sfx'
import ChibiAvatar from '../components/ChibiAvatar'
import Confetti from '../components/Confetti'
import './TrashSorting.css'
import './SaveEnergy.css'

const GAME_SECONDS = 40
const KID_FROM_MS = 8_000 // sau 8 giây bắt đầu có phòng "đang có bạn dùng"
const MAX_ACTIVE = 4

const DEVICES = {
  light: { icon: '💡', ten: 'Đèn lớp học' },
  fan: { icon: '🌀', ten: 'Quạt trần' },
  tap: { icon: '🚰', ten: 'Vòi nước' },
  tv: { icon: '📺', ten: 'Tivi thông minh' },
  pc: { icon: '💻', ten: 'Máy tính' },
}

const ROOMS = [
  { ten: 'Lớp 1A', theme: 'class', devices: ['light', 'fan'] },
  { ten: 'Thư viện', theme: 'media', devices: ['light', 'pc'] },
  { ten: 'Nhà vệ sinh', theme: 'water', devices: ['tap', 'light'] },
  { ten: 'Phòng Tin học', theme: 'media', devices: ['pc', 'fan'] },
  { ten: 'Lớp 3B', theme: 'class', devices: ['fan', 'light'] },
  { ten: 'Căng tin', theme: 'water', devices: ['tap', 'fan'] },
  { ten: 'Phòng Âm nhạc', theme: 'media', devices: ['tv', 'light'] },
  { ten: 'Lớp 5A', theme: 'class', devices: ['tv', 'fan'] },
  { ten: 'Phòng Y tế', theme: 'water', devices: ['tap', 'light'] },
]

const KIDS = [
  { id: 'girl', name: 'Bạn nhỏ đang học', hair: '#451a03', shirt: '#ec4899' },
  { id: 'boy', name: 'Bạn nhỏ đang đọc sách', hair: '#1e293b', shirt: '#3b82f6' },
  { id: 'teacher', name: 'Cô giáo đang soạn bài', hair: '#78350f', shirt: '#10b981' },
]

const pick = (arr) => arr[Math.floor(Math.random() * arr.length)]

/** Nội thất nền từng phòng học (Vector SVG) */
function RoomBackdropSvg({ theme }) {
  if (theme === 'water') {
    return (
      <svg className="se-backdrop-svg" viewBox="0 0 120 120" preserveAspectRatio="none" aria-hidden="true">
        {/* Gạch men tường phòng nước */}
        <rect x="0" y="0" width="120" height="86" fill="rgba(224, 242, 254, 0.32)" />
        <line x1="0" y1="28" x2="120" y2="28" stroke="rgba(255,255,255,0.35)" strokeWidth="1.5" />
        <line x1="0" y1="56" x2="120" y2="56" stroke="rgba(255,255,255,0.35)" strokeWidth="1.5" />
        <line x1="40" y1="0" x2="40" y2="86" stroke="rgba(255,255,255,0.3)" strokeWidth="1.5" />
        <line x1="80" y1="0" x2="80" y2="86" stroke="rgba(255,255,255,0.3)" strokeWidth="1.5" />
        {/* Gương soi & Bệ gạch */}
        <rect x="14" y="14" width="22" height="30" rx="11" fill="rgba(186, 230, 253, 0.55)" stroke="#ffffff" strokeWidth="2" />
        <rect x="0" y="84" width="120" height="36" fill="rgba(14, 116, 144, 0.28)" />
      </svg>
    )
  }
  if (theme === 'media') {
    return (
      <svg className="se-backdrop-svg" viewBox="0 0 120 120" preserveAspectRatio="none" aria-hidden="true">
        {/* Kệ sách thư viện / phòng chức năng */}
        <rect x="10" y="18" width="26" height="44" rx="3" fill="rgba(180, 83, 9, 0.35)" />
        <rect x="13" y="23" width="5" height="14" rx="1" fill="#f43f5e" opacity="0.7" />
        <rect x="19" y="25" width="5" height="12" rx="1" fill="#3b82f6" opacity="0.7" />
        <rect x="25" y="22" width="6" height="15" rx="1" fill="#10b981" opacity="0.7" />
        <rect x="13" y="42" width="7" height="14" rx="1" fill="#f59e0b" opacity="0.7" />
        <rect x="21" y="44" width="8" height="12" rx="1" fill="#8b5cf6" opacity="0.7" />
        {/* Bàn dài */}
        <rect x="8" y="82" width="104" height="10" rx="3" fill="rgba(146, 64, 14, 0.42)" />
      </svg>
    )
  }
  return (
    <svg className="se-backdrop-svg" viewBox="0 0 120 120" preserveAspectRatio="none" aria-hidden="true">
      {/* Rèm cửa sổ hai bên */}
      <path d="M0 0 L22 0 Q16 32 8 52 L0 50 Z" fill="rgba(251, 146, 60, 0.35)" />
      <path d="M120 0 L98 0 Q104 32 112 52 L120 50 Z" fill="rgba(251, 146, 60, 0.35)" />
      {/* Bảng xanh lớp học */}
      <rect x="22" y="20" width="76" height="38" rx="4" fill="rgba(6, 95, 70, 0.55)" stroke="rgba(217, 119, 6, 0.7)" strokeWidth="3" />
      <line x1="30" y1="32" x2="58" y2="32" stroke="rgba(255,255,255,0.45)" strokeWidth="2" strokeLinecap="round" />
      <line x1="30" y1="42" x2="48" y2="42" stroke="rgba(255,255,255,0.35)" strokeWidth="2" strokeLinecap="round" />
      {/* Bàn học gỗ */}
      <rect x="14" y="82" width="92" height="10" rx="3" fill="rgba(180, 83, 9, 0.45)" />
    </svg>
  )
}

/** Minh họa Vector SVG sinh động cho 5 loại thiết bị điện - nước */
function DeviceSvg({ type, active }) {
  if (type === 'light') {
    return (
      <svg className={`se-svg-device se-svg-device--light ${active ? 'is-on' : 'is-off'}`} viewBox="0 0 80 80" aria-hidden="true">
        {/* Dây treo đèn */}
        <line x1="40" y1="0" x2="40" y2="18" stroke="#475569" strokeWidth="3.5" />
        {/* Chao đèn */}
        <path d="M22 24 C22 15, 58 15, 58 24 Z" fill="#334155" stroke="#1e293b" strokeWidth="2" />
        {/* Quầng sáng và tia sáng khi đèn bật */}
        {active && (
          <g className="se-light-rays">
            <circle cx="40" cy="40" r="28" fill="rgba(254, 240, 138, 0.45)" />
            <line x1="40" y1="62" x2="40" y2="74" stroke="#f59e0b" strokeWidth="3.5" strokeLinecap="round" />
            <line x1="20" y1="54" x2="11" y2="62" stroke="#f59e0b" strokeWidth="3.5" strokeLinecap="round" />
            <line x1="60" y1="54" x2="69" y2="62" stroke="#f59e0b" strokeWidth="3.5" strokeLinecap="round" />
            <line x1="15" y1="38" x2="5" y2="38" stroke="#fbbf24" strokeWidth="3" strokeLinecap="round" />
            <line x1="65" y1="38" x2="75" y2="38" stroke="#fbbf24" strokeWidth="3" strokeLinecap="round" />
          </g>
        )}
        {/* Bóng đèn tròn */}
        <circle
          cx="40"
          cy="38"
          r="16"
          fill={active ? '#fef08a' : '#94a3b8'}
          stroke={active ? '#f59e0b' : '#475569'}
          strokeWidth="3"
        />
        {/* Dây tóc / Khuôn mặt bóng đèn */}
        <circle cx="34" cy="36" r="2.2" fill="#713f12" />
        <circle cx="46" cy="36" r="2.2" fill="#713f12" />
        <path
          d={active ? 'M35 43 Q40 48 45 43' : 'M36 44 L44 44'}
          fill="none"
          stroke="#713f12"
          strokeWidth="2.2"
          strokeLinecap="round"
        />
      </svg>
    )
  }

  if (type === 'fan') {
    return (
      <svg className={`se-svg-device se-svg-device--fan ${active ? 'is-on' : 'is-off'}`} viewBox="0 0 80 80" aria-hidden="true">
        <line x1="40" y1="0" x2="40" y2="20" stroke="#475569" strokeWidth="3.5" />
        <g className="se-fan-rotor" style={{ transformOrigin: '40px 40px' }}>
          {/* 4 cánh quạt trần */}
          <ellipse cx="40" cy="16" rx="8" ry="16" fill={active ? '#0ea5e9' : '#64748b'} stroke="#0369a1" strokeWidth="2" />
          <ellipse cx="40" cy="64" rx="8" ry="16" fill={active ? '#0ea5e9' : '#64748b'} stroke="#0369a1" strokeWidth="2" />
          <ellipse cx="16" cy="40" rx="16" ry="8" fill={active ? '#38bdf8' : '#64748b'} stroke="#0369a1" strokeWidth="2" />
          <ellipse cx="64" cy="40" rx="16" ry="8" fill={active ? '#38bdf8' : '#64748b'} stroke="#0369a1" strokeWidth="2" />
        </g>
        {/* Bầu quạt trung tâm */}
        <circle cx="40" cy="40" r="10" fill={active ? '#facc15' : '#cbd5e1'} stroke="#1e293b" strokeWidth="2.5" />
        <circle cx="40" cy="40" r="4" fill="#ffffff" />
      </svg>
    )
  }

  if (type === 'tap') {
    return (
      <svg className={`se-svg-device se-svg-device--tap ${active ? 'is-on' : 'is-off'}`} viewBox="0 0 80 80" aria-hidden="true">
        {/* Ống dẫn & Vòi nước Inox */}
        <path
          d="M14 26 L44 26 C52 26, 56 30, 56 38 L56 43 L44 43 L44 38 C44 36, 42 35, 40 35 L14 35 Z"
          fill="#e2e8f0"
          stroke="#334155"
          strokeWidth="2.5"
          strokeLinejoin="round"
        />
        {/* Tay vặn vòi đỏ/xanh */}
        <rect x="26" y="16" width="16" height="6" rx="3" fill={active ? '#ef4444' : '#10b981'} stroke="#1e293b" strokeWidth="2" />
        <rect x="31" y="21" width="6" height="6" fill="#94a3b8" stroke="#1e293b" strokeWidth="1.5" />
        {/* Dòng nước chảy xối xả khi quên khóa */}
        {active && (
          <g className="se-water-stream">
            <rect x="46" y="43" width="8" height="24" rx="4" fill="#38bdf8" />
            <circle cx="42" cy="63" r="3" fill="#7dd3fc" />
            <circle cx="58" cy="61" r="3.5" fill="#7dd3fc" />
            <ellipse cx="50" cy="67" rx="18" ry="5" fill="#0284c7" opacity="0.75" />
          </g>
        )}
        {/* Bồn rửa tay sứ trắng */}
        <path d="M16 64 L68 64 L62 76 L22 76 Z" fill="#ffffff" stroke="#0284c7" strokeWidth="2.5" strokeLinejoin="round" />
      </svg>
    )
  }

  if (type === 'tv') {
    return (
      <svg className={`se-svg-device se-svg-device--tv ${active ? 'is-on' : 'is-off'}`} viewBox="0 0 80 80" aria-hidden="true">
        {/* Khung Tivi */}
        <rect x="12" y="18" width="56" height="38" rx="6" fill="#1e293b" stroke="#0f172a" strokeWidth="3" />
        <rect x="16" y="22" width="48" height="30" rx="3" fill={active ? '#38bdf8' : '#334155'} />
        {active && (
          <g>
            {/* Hình ảnh thiên nhiên đang phát trên Tivi */}
            <circle cx="26" cy="30" r="5" fill="#fde047" />
            <polygon points="16,52 32,36 46,52" fill="#22c55e" />
            <polygon points="34,52 48,38 64,52" fill="#16a34a" />
            <text x="54" y="34" fontSize="11">🎵</text>
          </g>
        )}
        {/* Chân đế Tivi */}
        <rect x="35" y="56" width="10" height="7" fill="#475569" />
        <rect x="25" y="63" width="30" height="4" rx="2" fill="#334155" />
      </svg>
    )
  }

  // Mặc định: Máy tính (PC)
  return (
    <svg className={`se-svg-device se-svg-device--pc ${active ? 'is-on' : 'is-off'}`} viewBox="0 0 80 80" aria-hidden="true">
      <rect x="16" y="18" width="48" height="34" rx="5" fill="#334155" stroke="#0f172a" strokeWidth="2.5" />
      <rect x="20" y="22" width="40" height="26" rx="2" fill={active ? '#a7f3d0' : '#475569'} />
      {active && (
        <g>
          <rect x="24" y="26" width="18" height="4" rx="2" fill="#059669" />
          <rect x="24" y="33" width="28" height="4" rx="2" fill="#10b981" />
          <rect x="24" y="40" width="22" height="4" rx="2" fill="#34d399" />
        </g>
      )}
      <polygon points="34,52 46,52 50,60 30,60" fill="#64748b" />
      <rect x="22" y="61" width="36" height="5" rx="2.5" fill="#94a3b8" stroke="#334155" strokeWidth="1.5" />
    </svg>
  )
}

/** Nhân vật Học sinh / Cô giáo Chibi đang sử dụng phòng (Vector SVG) */
function ChibiOccupantSvg({ kid }) {
  const hair = kid?.hair || '#451a03'
  const shirt = kid?.shirt || '#3b82f6'
  return (
    <div className="se-occupant" aria-hidden="true">
      <span className="se-occupant__badge">📖 Đang dùng</span>
      <svg className="se-occupant__svg" viewBox="0 0 64 64" width="44" height="44">
        {/* Thân áo */}
        <path d="M16 58 C16 42, 48 42, 48 58 Z" fill={shirt} stroke="#ffffff" strokeWidth="2" />
        {/* Khuôn mặt Chibi */}
        <circle cx="32" cy="28" r="15" fill="#fde68a" stroke="#b45309" strokeWidth="2" />
        {/* Mái tóc */}
        <path d="M16 26 C16 10, 48 10, 48 26 C42 18, 22 18, 16 26 Z" fill={hair} />
        {/* Mắt long lanh & Nụ cười */}
        <circle cx="26" cy="29" r="2.3" fill="#1e293b" />
        <circle cx="38" cy="29" r="2.3" fill="#1e293b" />
        <circle cx="22" cy="33" r="2.5" fill="#f43f5e" opacity="0.45" />
        <circle cx="42" cy="33" r="2.5" fill="#f43f5e" opacity="0.45" />
        <path d="M28 35 Q32 39 36 35" fill="none" stroke="#92400e" strokeWidth="2.2" strokeLinecap="round" />
        {/* Quyển sách đang đọc trên tay */}
        <path d="M18 48 L32 51 L46 48 L46 60 L32 63 L18 60 Z" fill="#ffffff" stroke="#0284c7" strokeWidth="2" />
        <line x1="32" y1="51" x2="32" y2="63" stroke="#0284c7" strokeWidth="2" />
      </svg>
    </div>
  )
}

const newGameState = () => ({
  cells: ROOMS.map(() => ({ mode: 'idle', device: null, since: 0, ttl: 0, kid: null, fx: null })),
  score: 0,
  wrong: 0,
  missed: 0,
  streak: 0,
  elapsed: 0,
  spawnAcc: 600,
  floaters: [],
  particles: [],
  banner: null,
  shakeAt: 0,
})

function spawn(st, now, ramp) {
  const idle = st.cells.map((c, i) => (c.mode === 'idle' && (!c.fx || now - c.fx.at > 450) ? i : -1)).filter((i) => i >= 0)
  if (!idle.length) return
  const i = pick(idle)
  const c = st.cells[i]
  c.device = pick(ROOMS[i].devices)
  c.since = now
  if (st.elapsed > KID_FROM_MS && Math.random() < 0.3) {
    c.mode = 'inuse'
    c.kid = pick(KIDS)
    c.ttl = 2600 + Math.random() * 1200
  } else {
    c.mode = 'waste'
    c.kid = null
    c.ttl = 3400 - 1300 * ramp
  }
}

export default function SaveEnergy() {
  const navigate = useNavigate()
  const { user, setUser } = usePlayer()
  const [phase, setPhase] = useState('intro') // intro | playing | submitting | result
  const [timeLeft, setTimeLeft] = useState(GAME_SECONDS)
  const [result, setResult] = useState(null)
  const [startError, setStartError] = useState('')
  const [muted, setMuted] = useState(isSoundMuted)
  const [, force] = useReducer((x) => x + 1, 0)

  useEffect(() => {
    const unsub = subscribeSoundMute(setMuted)
    return () => {
      unsub()
      bgm.stop()
    }
  }, [])

  const gameRef = useRef(newGameState())
  const sessionRef = useRef(null)
  const finishingRef = useRef(false)

  const start = async () => {
    setStartError('')
    try {
      const s = await batDauGame('save_energy')
      sessionRef.current = s.id
      gameRef.current = newGameState()
      finishingRef.current = false
      setResult(null)
      setTimeLeft(GAME_SECONDS)
      setPhase('playing')
      bgm.start('energy')
    } catch (e) {
      setStartError(e.message)
    }
  }

  const finish = async () => {
    if (finishingRef.current) return
    finishingRef.current = true
    bgm.stop()
    setPhase('submitting')
    const st = gameRef.current
    const stats = { score: st.score, wrong: st.wrong, missed: st.missed }
    try {
      const res = await nopKetQuaGame(sessionRef.current, st.score)
      setUser(res.user)
      setResult({ ...res, ...stats })
      if (res.earned > 0) sfx.win()
    } catch (e) {
      setResult({ error: e.message, earned: 0, ...stats })
    }
    setPhase('result')
  }

  // Đồng hồ đếm ngược
  useEffect(() => {
    if (phase !== 'playing') return
    const id = setInterval(() => setTimeLeft((t) => t - 1), 1000)
    return () => clearInterval(id)
  }, [phase])

  useEffect(() => {
    if (phase === 'playing') {
      if (timeLeft <= 10 && timeLeft > 0) {
        bgm.setFast(true)
        sfx.tick()
      }
      if (timeLeft <= 0) finish()
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [timeLeft, phase])

  // Vòng lặp game: bật thiết bị ngẫu nhiên, hết giờ thì tính là lãng phí
  useEffect(() => {
    if (phase !== 'playing') return
    let raf
    let last = performance.now()
    const loop = (now) => {
      const dt = Math.min(64, now - last)
      last = now
      const st = gameRef.current
      st.elapsed += dt
      const ramp = Math.min(1, st.elapsed / (GAME_SECONDS * 1000))
      st.spawnAcc += dt
      const active = st.cells.filter((c) => c.mode !== 'idle').length
      if (st.spawnAcc >= 1150 - 500 * ramp && active < MAX_ACTIVE + Math.round(ramp)) {
        st.spawnAcc = 0
        spawn(st, now, ramp)
      }
      st.cells.forEach((c) => {
        if (c.mode === 'idle' || now - c.since < c.ttl) return
        if (c.mode === 'inuse') {
          // Bạn nhỏ đi ra ngoài nhưng quên tắt → thành lãng phí
          c.mode = 'waste'
          c.kid = null
          c.since = now
          c.ttl = 3000 - 1000 * ramp
          c.fx = { type: 'left', at: now }
        } else {
          c.mode = 'idle'
          c.fx = { type: 'lost', at: now }
          st.missed++
          st.streak = 0
        }
      })
      st.floaters = st.floaters.filter((f) => now - f.at < 900)
      st.particles = st.particles.filter((p) => now - p.at < p.ttl)
      force()
      raf = requestAnimationFrame(loop)
    }
    raf = requestAnimationFrame(loop)
    return () => cancelAnimationFrame(raf)
  }, [phase])

  const onTap = (i) => {
    const st = gameRef.current
    const c = st.cells[i]
    const now = performance.now()
    if (c.mode === 'waste') {
      const devType = c.device || 'light'
      st.score++
      st.streak++
      c.mode = 'idle'
      c.fx = { type: 'off', at: now }

      const icons =
        devType === 'tap'
          ? ['💧', '💦', '🫧', '✨']
          : devType === 'fan'
            ? ['🌀', '🍃', '💨', '✨']
            : ['⚡', '💡', '✨', '⭐']

      for (let p = 0; p < 6; p++) {
        const angle = (Math.PI * 2 * p) / 6 + (Math.random() - 0.5) * 0.4
        const dist = 32 + Math.random() * 32
        st.particles.push({
          id: now + Math.random(),
          cell: i,
          vx: Math.cos(angle) * dist,
          vy: Math.sin(angle) * dist - 15,
          icon: icons[p % icons.length],
          at: now,
          ttl: 600,
        })
      }

      st.floaters.push({ id: now + Math.random(), cell: i, text: st.streak >= 3 ? `+1 🔥${st.streak}` : 'Tắt rồi! +1', ok: true, at: now })
      sfx.switchOff(st.streak)
    } else if (c.mode === 'inuse') {
      st.wrong++
      st.streak = 0
      st.shakeAt = now
      c.fx = { type: 'oops', at: now }
      const icons = ['⚠️', '❌', '🚫']
      for (let p = 0; p < 4; p++) {
        st.particles.push({
          id: now + Math.random(),
          cell: i,
          vx: (Math.random() - 0.5) * 45,
          vy: -20 - Math.random() * 25,
          icon: icons[p % icons.length],
          at: now,
          ttl: 500,
        })
      }
      st.floaters.push({ id: now + Math.random(), cell: i, text: 'Đang học mà!', ok: false, at: now })
      st.banner = { text: `📖 Có bạn đang dùng ${DEVICES[c.device].ten.toLowerCase()} ở ${ROOMS[i].ten}! Chỉ tắt phòng trống bị bỏ quên nhé.`, at: now }
      sfx.wrong()
    }
  }

  const exit = () => {
    if (phase === 'playing' && !window.confirm('Thoát bây giờ thì ván này sẽ không được tính điểm. Em chắc chứ?')) return
    bgm.stop()
    navigate('/')
  }

  // ---------- Màn giới thiệu ----------
  if (phase === 'intro') {
    return (
      <main className="ts-screen ts-intro se-intro">
        <button className="ts-close" onClick={exit} aria-label="Về khu vườn" id="game-exit">✕</button>
        <h1 className="ts-title">Biệt Đội <span className="se-accent">Tiết Kiệm</span></h1>
        <p className="ts-sub">Tuần tra các tầng lớp học, chạm nhanh tắt đèn, quạt, vòi nước bị bỏ quên!</p>

        <ul className="se-howto">
          <li className="se-howto__card is-good">
            <div className="se-howto__demo se-room is-waste is-demo">
              <RoomBackdropSvg theme="class" />
              <DeviceSvg type="light" active={true} />
              <span className="se-waste-tag">⚠️ Quên tắt</span>
            </div>
            <b>Phòng trống bỏ quên</b>
            <small>Đèn, quạt, nước đang bật mà không có ai → <em>Chạm để tắt!</em></small>
          </li>
          <li className="se-howto__card is-bad">
            <div className="se-howto__demo se-room is-inuse is-demo">
              <RoomBackdropSvg theme="class" />
              <DeviceSvg type="fan" active={true} />
              <ChibiOccupantSvg kid={KIDS[0]} />
            </div>
            <b>Có bạn đang học</b>
            <small>Phòng viền xanh có bạn Chibi đang ngồi → <em>Để yên nhé!</em></small>
          </li>
        </ul>

        <div className="ts-rules">
          <span>⏱ {GAME_SECONDS} giây</span>
          <span>⭐ Tối đa {MAX_REWARD_PER_ROUND} điểm/ván</span>
          <span>☀️ Hôm nay còn {user.con_lai_hom_nay} điểm</span>
        </div>
        {user.con_lai_hom_nay === 0 && (
          <p className="ts-warn">Hôm nay em đã đủ điểm rồi. Vẫn chơi được nhưng sẽ không cộng thêm điểm nhé!</p>
        )}
        {startError && <p className="ts-warn">{startError}</p>}
        <button className="btn btn--primary btn--lg ts-start" onClick={start} id="start-game">
          ▶ Bắt đầu tuần tra
        </button>
      </main>
    )
  }

  // ---------- Màn kết quả ----------
  if (phase === 'submitting' || phase === 'result') {
    const r = result
    const newXp = user.tong_diem_tich_luy
    return (
      <main className="ts-screen ts-result">
        {r && r.earned > 0 && <Confetti count={60} />}
        {phase === 'submitting' || !r ? (
          <div className="screen-center">
            <div className="spinner" />
            <p>Chibi đang đếm số điện nước tiết kiệm được…</p>
          </div>
        ) : (
          <>
            <div className="ts-result__stars" aria-hidden="true">
              {[1, 2, 3].map((i) => (
                <span key={i} className={r.score >= i * 5 - 2 ? 'is-on' : ''} style={{ '--i': i }}>★</span>
              ))}
            </div>
            <h1 className="ts-title">
              {r.score >= 13 ? 'Siêu tiết kiệm!' : r.score >= 7 ? 'Giỏi lắm!' : 'Cố lên nào!'}
            </h1>

            {r.levelUp ? (
              <div className="levelup">
                <p className="levelup__label">✨ Chibi đã tiến hóa! ✨</p>
                <ChibiAvatar xp={newXp} size={170} celebrate />
                <p className="levelup__name">{getLevel(newXp).ten}</p>
              </div>
            ) : (
              <ChibiAvatar xp={newXp} size={140} />
            )}

            <dl className="ts-stats">
              <div><dt>Đã tắt</dt><dd className="ok">{r.score}</dd></div>
              <div><dt>Tắt nhầm</dt><dd className="bad">{r.wrong}</dd></div>
              <div><dt>Lãng phí</dt><dd>{r.missed}</dd></div>
            </dl>

            {r.error ? (
              <p className="ts-warn">{r.error}</p>
            ) : (
              <div className="ts-reward">
                <span className="ts-reward__chip">⭐ +{r.earned} XP</span>
                <span className="ts-reward__chip ts-reward__chip--coin">🍃 +{r.earned} Xu</span>
              </div>
            )}
            {r.roundCapped && !r.dailyCapped && <p className="ts-hint">Mỗi ván được tối đa {MAX_REWARD_PER_ROUND} điểm thôi nha.</p>}
            {r.dailyCapped && <p className="ts-hint">Hôm nay em đã đạt giới hạn điểm, mai chơi tiếp nhé! 🌙</p>}
            <p className="se-fact">💡 Tắt 1 bóng đèn và quạt không dùng trong giờ ra chơi giúp trường tiết kiệm hàng trăm kWh điện mỗi tháng!</p>

            <div className="ts-actions">
              <button className="btn btn--ghost" onClick={() => navigate('/')} id="back-home">🏡 Về khu vườn</button>
              <button className="btn btn--primary" onClick={start} id="play-again">↻ Chơi lại</button>
            </div>
          </>
        )}
      </main>
    )
  }

  // ---------- Đang chơi ----------
  const st = gameRef.current
  const now = performance.now()
  const banner = st.banner && now - st.banner.at < 3000 ? st.banner : null
  const isShaking = st.shakeAt && now - st.shakeAt < 360

  return (
    <main className="ts-screen ts-play">
      <div className={`se-arena ${isShaking ? 'is-shaking' : ''}`}>
        {/* Bầu trời trường học có mây trôi và mặt trời */}
        <div className="se-sky-decor" aria-hidden="true">
          <span className="se-cloud se-cloud--1">☁️</span>
          <span className="se-cloud se-cloud--2">☁️</span>
        </div>

        <div className="ts-hud">
          <button className="ts-close ts-close--inline" onClick={exit} aria-label="Thoát" id="game-exit-playing">✕</button>
          <div className={`ts-timer ${timeLeft <= 10 ? 'is-low' : ''}`} id="game-timer">
            <span>⏱</span> {Math.max(0, timeLeft)}s
            <div className="ts-timer__bar" style={{ width: `${(Math.max(0, timeLeft) / GAME_SECONDS) * 100}%` }} />
          </div>
          {st.streak >= 2 && (
            <div key={st.streak} className="ts-combo-badge">
              🔥 x{st.streak}
            </div>
          )}
          <div className="ts-score" id="game-score">⚡ {st.score}</div>
          <button
            type="button"
            className={`ts-sound-btn ${muted ? 'is-muted' : ''}`}
            onClick={toggleSoundMute}
            aria-label={muted ? 'Bật âm thanh' : 'Tắt âm thanh'}
            title={muted ? 'Bật nhạc & âm thanh' : 'Tắt nhạc & âm thanh'}
          >
            {muted ? '🔇' : '🔊'}
          </button>
        </div>

        {banner && <div key={banner.at} className="ts-banner ts-banner--wrong">{banner.text}</div>}

        <div className="se-school">
          <div className="se-roof" aria-hidden="true">
            <div className="se-roof__flag">🇻🇳</div>
            <div className="se-roof__clock">🕛</div>
            <span>🏫 TRƯỜNG TIỂU HỌC XANH</span>
          </div>

          <div className="se-grid">
            {st.cells.map((c, i) => {
              const fx = c.fx && now - c.fx.at < 600 ? c.fx.type : null
              const left = c.mode !== 'idle' ? Math.max(0, 1 - (now - c.since) / c.ttl) : 0
              const devKey = c.device || ROOMS[i].devices[0]
              const dev = DEVICES[devKey]
              const isActive = c.mode === 'waste' || c.mode === 'inuse'

              return (
                <button
                  key={`${i}-${c.fx?.at || 0}`}
                  type="button"
                  id={`room-${i}`}
                  className={`se-room se-room--${ROOMS[i].theme} is-${c.mode} ${fx ? `fx-${fx}` : ''} ${c.mode === 'waste' && left < 0.35 ? 'is-urgent' : ''}`}
                  style={{ '--left': left }}
                  onPointerDown={(e) => {
                    e.preventDefault()
                    onTap(i)
                  }}
                  aria-label={`${ROOMS[i].ten}: ${c.mode === 'waste' ? `${dev.ten} đang bật, không có ai` : c.mode === 'inuse' ? 'có bạn đang dùng' : 'đã tắt'}`}
                >
                  <RoomBackdropSvg theme={ROOMS[i].theme} />

                  {c.mode === 'waste' && <span className="se-ring" aria-hidden="true" />}
                  {fx === 'off' && <span className="se-ripple" aria-hidden="true" />}

                  <div className="se-device-wrap">
                    <DeviceSvg type={devKey} active={isActive} />
                  </div>

                  {c.mode === 'inuse' && <ChibiOccupantSvg kid={c.kid} />}
                  {c.mode === 'waste' && (
                    <>
                      <span className="se-alert" aria-hidden="true">!</span>
                      <span className="se-waste-tag" aria-hidden="true">⚡ Tắt ngay!</span>
                    </>
                  )}
                  {fx === 'lost' && <span className="se-puff" aria-hidden="true">💸</span>}
                  {fx === 'left' && <span className="se-puff" aria-hidden="true">🚪</span>}

                  <span className="se-room__name">{ROOMS[i].ten}</span>

                  {st.floaters
                    .filter((f) => f.cell === i)
                    .map((f) => (
                      <span key={f.id} className={`ts-floater se-floater ${f.ok ? 'is-ok' : 'is-bad'}`}>{f.text}</span>
                    ))}
                  {st.particles
                    .filter((p) => p.cell === i)
                    .map((p) => {
                      const prog = Math.min(1, (now - p.at) / p.ttl)
                      const curX = p.vx * prog
                      const curY = p.vy * prog + 15 * prog * prog
                      const scale = 1 - 0.25 * prog
                      const opacity = 1 - prog
                      return (
                        <span
                          key={p.id}
                          className="se-particle"
                          style={{
                            left: '50%',
                            top: '50%',
                            transform: `translate(calc(-50% + ${curX}px), calc(-50% + ${curY}px)) scale(${scale})`,
                            opacity,
                            fontSize: '1.25rem',
                          }}
                        >
                          {p.icon}
                        </span>
                      )
                    })}
                </button>
              )
            })}
          </div>

          <div className="se-school__lawn" aria-hidden="true">
            <span>🌳</span>
            <span>🌻</span>
            <span>🌿</span>
            <span>🌺</span>
            <span>🌳</span>
          </div>
        </div>

        <div className="se-legend">
          <span>⚠️ Phòng vàng trống → <b>Chạm tắt ngay</b></span>
          <span>📖 Phòng xanh có bạn → <b>Để yên</b></span>
        </div>
      </div>
    </main>
  )
}
