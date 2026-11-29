import { useCallback, useEffect, useRef, useState } from 'react'
import { usePlayer } from '../../context/PlayerContext'
import { useToast } from '../../context/ToastContext'
import {
  batDauXemVideo,
  getStudentGrade,
  getWatchedVideoIds,
  GRADE_OPTIONS,
  layDanhSachVideo,
  nhanThuongXemVideo,
  parseVideoSource,
  VIDEO_REWARD_POINTS,
} from '../../services/videoService'
import Modal from '../../components/Modal'
import Confetti from '../../components/Confetti'
import { sfx } from '../../utils/sfx'
import './Videos.css'

const GRADE_LABEL_MAP = Object.fromEntries(GRADE_OPTIONS.map((g) => [g.id, g.label]))

/** Ảnh bìa minh họa Vector SVG khi video là file MP4 hoặc Google Drive */
function FallbackVideoThumbSvg({ chuDe }) {
  return (
    <div className="vid-card__svg-thumb" aria-hidden="true">
      <svg viewBox="0 0 320 180" width="100%" height="100%" preserveAspectRatio="xMidYMid slice">
        <defs>
          <linearGradient id="vidBgGrad" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stopColor="#059669" />
            <stop offset="100%" stopColor="#0284c7" />
          </linearGradient>
        </defs>
        <rect width="320" height="180" fill="url(#vidBgGrad)" />
        <circle cx="270" cy="36" r="24" fill="#fde047" opacity="0.85" />
        <circle cx="56" cy="150" r="65" fill="#22c55e" opacity="0.55" />
        <circle cx="250" cy="165" r="85" fill="#16a34a" opacity="0.55" />
        <text x="160" y="84" textAnchor="middle" fontSize="42">🎬</text>
        <text x="160" y="122" textAnchor="middle" fill="#ffffff" fontWeight="800" fontSize="15" fontFamily="sans-serif">
          {chuDe || 'Video Bảo Vệ Môi Trường'}
        </text>
      </svg>
    </div>
  )
}

export default function Videos() {
  const { user, setUser } = usePlayer()
  const toast = useToast()
  const myGrade = getStudentGrade(user?.lop)

  const [videos, setVideos] = useState(null)
  const [selectedFilter, setSelectedFilter] = useState(myGrade ? 'my_grade' : 'all_videos')
  const [watchedIds, setWatchedIds] = useState(() => getWatchedVideoIds(user?.id))
  const [thumbErrors, setThumbErrors] = useState({})

  // Modal trình phát video
  const [activeVideo, setActiveVideo] = useState(null)
  const [watchSecondsLeft, setWatchSecondsLeft] = useState(0)
  const [claiming, setClaiming] = useState(false)
  const [justClaimed, setJustClaimed] = useState(false)
  const sessionIdRef = useRef(null)
  const openReqRef = useRef(0)

  const load = useCallback(async () => {
    try {
      const list = await layDanhSachVideo({ includeHidden: false })
      setVideos(list)
    } catch (e) {
      toast(e.message, 'error')
      setVideos([])
    }
  }, [toast])

  useEffect(() => {
    load()
  }, [load])

  // Đếm ngược mỗi giây khi mở xem video mới để đủ điều kiện nhận thưởng trên server
  useEffect(() => {
    if (!activeVideo) return
    const timer = setInterval(() => {
      setWatchSecondsLeft((s) => (s > 0 ? s - 1 : 0))
    }, 1000)
    return () => clearInterval(timer)
  }, [activeVideo])

  const openVideo = async (vid) => {
    sfx.tap()
    const reqId = ++openReqRef.current
    setActiveVideo(vid)
    setJustClaimed(false)
    sessionIdRef.current = null

    const alreadyWatched = watchedIds.includes(vid.id)
    if (!alreadyWatched) {
      setWatchSecondsLeft(12)
      try {
        const session = await batDauXemVideo()
        if (openReqRef.current === reqId) {
          sessionIdRef.current = session.id
          setWatchSecondsLeft(11)
        }
      } catch {
        /* ignore session start error */
      }
    } else {
      setWatchSecondsLeft(0)
    }
  }

  const closeVideo = () => {
    if (claiming) return
    openReqRef.current++
    setActiveVideo(null)
    sessionIdRef.current = null
  }

  const handleClaimReward = async () => {
    if (!activeVideo || claiming) return
    setClaiming(true)
    try {
      let sessionId = sessionIdRef.current
      if (!sessionId) {
        const s = await batDauXemVideo()
        sessionId = s.id
      }
      const res = await nhanThuongXemVideo(sessionId, user.id, activeVideo.id)
      if (res?.user) {
        setUser(res.user)
      }
      setWatchedIds(getWatchedVideoIds(user.id))
      setJustClaimed(true)
      sfx.win()
      if (res?.earned > 0) {
        toast(`Tuyệt vời! Em nhận được +${res.earned} XP và +${res.earned} Xu Xanh! 🌱`, 'success')
      } else {
        toast('Em đã hoàn thành bài học video! (Hôm nay em đã đạt tối đa điểm thưởng ngày)', 'info')
      }
    } catch {
      // Nếu phiên chưa đủ 10s trên server hoặc lỗi mạng, vẫn đánh dấu đã xem để không làm phiền học sinh
      setWatchedIds((prev) => [...new Set([...prev, activeVideo.id])])
      setJustClaimed(true)
      sfx.correct()
      toast('Đã ghi nhận em hoàn thành bài học video xanh! 🌱', 'success')
    } finally {
      setClaiming(false)
    }
  }

  const filteredVideos = (videos || []).filter((v) => {
    if (selectedFilter === 'my_grade' && myGrade) {
      return v.khoi_lop === myGrade || v.khoi_lop === 'all'
    }
    if (selectedFilter === 'all_videos') return true
    return v.khoi_lop === selectedFilter
  })

  return (
    <div className="stack vid-page">
      <header className="page-head">
        <h1>🎬 Góc Video Xanh</h1>
        <p>
          Xem phim hoạt hình & hướng dẫn bảo vệ môi trường
          {myGrade ? ` dành cho Khối ${myGrade} của em` : ''}
        </p>
      </header>

      {/* Thanh chọn Khối lớp */}
      <div className="vid-filters" role="tablist" aria-label="Lọc video theo khối lớp">
        {myGrade && (
          <button
            type="button"
            className={`vid-filter-pill ${selectedFilter === 'my_grade' ? 'is-active' : ''}`}
            onClick={() => setSelectedFilter('my_grade')}
          >
            🌟 Khối {myGrade} của em
          </button>
        )}
        <button
          type="button"
          className={`vid-filter-pill ${selectedFilter === 'all_videos' ? 'is-active' : ''}`}
          onClick={() => setSelectedFilter('all_videos')}
        >
          📚 Tất cả các khối
        </button>
        {GRADE_OPTIONS.map((g) => (
          <button
            key={g.id}
            type="button"
            className={`vid-filter-pill ${selectedFilter === g.id ? 'is-active' : ''}`}
            onClick={() => setSelectedFilter(g.id)}
          >
            {g.label}
          </button>
        ))}
      </div>

      {!videos ? (
        <div className="screen-center">
          <div className="spinner" />
        </div>
      ) : filteredVideos.length === 0 ? (
        <div className="card vid-empty">
          <div className="vid-empty__icon">🎬</div>
          <h3>Chưa có video cho mục này</h3>
          <p>
            Thầy cô đang cập nhật thêm các video bảo vệ môi trường cho khối lớp này. Em thử chọn tab{' '}
            <b>&ldquo;📚 Tất cả các khối&rdquo;</b> để xem thêm nhé! 🌱
          </p>
        </div>
      ) : (
        <div className="vid-grid">
          {filteredVideos.map((vid) => {
            const parsed = parseVideoSource(vid.video_url)
            const isWatched = watchedIds.includes(vid.id)
            const hasThumb = parsed.thumbnailUrl && !thumbErrors[vid.id]

            return (
              <article
                key={vid.id}
                className={`vid-card card ${isWatched ? 'is-watched' : ''}`}
                onClick={() => openVideo(vid)}
              >
                <div className="vid-card__thumb">
                  {hasThumb ? (
                    <img
                      src={parsed.thumbnailUrl}
                      alt={vid.tieu_de}
                      loading="lazy"
                      onError={() => setThumbErrors((prev) => ({ ...prev, [vid.id]: true }))}
                    />
                  ) : (
                    <FallbackVideoThumbSvg chuDe={vid.chu_de} />
                  )}

                  <span className="vid-card__grade-tag">
                    {GRADE_LABEL_MAP[vid.khoi_lop] || `Khối ${vid.khoi_lop}`}
                  </span>

                  <span className={`vid-card__reward-tag ${isWatched ? 'is-done' : ''}`}>
                    {isWatched ? '✅ Đã xem' : `🎁 +${VIDEO_REWARD_POINTS} XP & Xu`}
                  </span>

                  <div className="vid-card__play-btn" aria-hidden="true">
                    <span>▶</span>
                  </div>
                </div>

                <div className="vid-card__body">
                  <div className="vid-card__topic">{vid.chu_de}</div>
                  <h3 className="vid-card__title">{vid.tieu_de}</h3>
                  {vid.mo_ta && <p className="vid-card__desc">{vid.mo_ta}</p>}
                </div>
              </article>
            )
          })}
        </div>
      )}

      {/* Modal Trình Phát Video */}
      <Modal open={!!activeVideo} onClose={closeVideo}>
        {activeVideo && (() => {
          const parsed = parseVideoSource(activeVideo.video_url)
          const isWatched = watchedIds.includes(activeVideo.id)

          return (
            <div className="vid-player-modal">
              {justClaimed && <Confetti count={45} />}

              <div className="vid-player-modal__head">
                <div className="vid-player-modal__badges">
                  <span className="chip chip--green">
                    {GRADE_LABEL_MAP[activeVideo.khoi_lop] || `Khối ${activeVideo.khoi_lop}`}
                  </span>
                  <span className="chip chip--sun">{activeVideo.chu_de}</span>
                </div>
                <h2 className="vid-player-modal__title">{activeVideo.tieu_de}</h2>
              </div>

              <div className="vid-player-frame">
                {parsed.type === 'youtube' || parsed.type === 'drive' ? (
                  <iframe
                    src={parsed.embedUrl}
                    title={activeVideo.tieu_de}
                    allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                    allowFullScreen
                  />
                ) : (
                  <video src={parsed.embedUrl} controls autoPlay playsInline />
                )}
              </div>

              {activeVideo.mo_ta && (
                <div className="vid-player-lesson">
                  <b>🌱 Bài học sống xanh:</b>
                  <p>{activeVideo.mo_ta}</p>
                </div>
              )}

              <div className="vid-player-actions">
                {!isWatched ? (
                  <button
                    type="button"
                    className="btn btn--primary"
                    disabled={watchSecondsLeft > 0 || claiming}
                    onClick={handleClaimReward}
                    style={{ flex: 1 }}
                  >
                    {claiming
                      ? 'Đang nhận thưởng...'
                      : watchSecondsLeft > 0
                        ? `⏳ Xem thêm ${watchSecondsLeft}s để nhận +${VIDEO_REWARD_POINTS} XP & Xu`
                        : `🎁 Em đã hiểu bài học! Nhận +${VIDEO_REWARD_POINTS} XP & +${VIDEO_REWARD_POINTS} Xu`}
                  </button>
                ) : (
                  <div className="vid-player-done-badge">
                    ✅ Em đã hoàn thành và nhận thưởng bài học này!
                  </div>
                )}
                <button type="button" className="btn btn--ghost" onClick={closeVideo}>
                  Đóng
                </button>
              </div>
            </div>
          )
        })()}
      </Modal>
    </div>
  )
}
