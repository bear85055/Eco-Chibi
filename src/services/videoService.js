import { supabase } from './supabaseClient'
import { batDauGame, nopKetQuaGame } from './gameService'

const VIDEO_PREFIX = '[VIDEO] '
const META_PREFIX = '__ECO_VIDEO__:'
const LOCAL_VIDEO_KEY = 'ecochibi_videos_v2'
const WATCHED_PREFIX = 'ecochibi_watched_videos_'

export const VIDEO_REWARD_POINTS = 3

export const GRADE_OPTIONS = [
  { id: 'all', label: '🏫 Toàn trường', shortLabel: 'Toàn trường' },
  { id: '1', label: '🌱 Khối 1', shortLabel: 'Khối 1' },
  { id: '2', label: '🌿 Khối 2', shortLabel: 'Khối 2' },
  { id: '3', label: '🍀 Khối 3', shortLabel: 'Khối 3' },
  { id: '4', label: '🌳 Khối 4', shortLabel: 'Khối 4' },
  { id: '5', label: '🌍 Khối 5', shortLabel: 'Khối 5' },
]

export const TOPIC_OPTIONS = [
  '♻️ Phân loại rác',
  '💡 Tiết kiệm điện nước',
  '🌳 Trồng cây & Thiên nhiên',
  '🛍️ Giảm rác thải nhựa',
  '🏫 Hoạt động trường mình',
]

/**
 * Bộ video hoạt hình giáo dục môi trường tiếng Việt phân theo từng Khối lớp (1 -> 5 & Toàn trường)
 */
export const DEFAULT_VIDEOS = [
  {
    id: 'seed-vid-all-1',
    tieu_de: 'Kỹ năng sống: Học cách phân loại rác & dọn dẹp vệ sinh',
    khoi_lop: 'all',
    chu_de: '♻️ Phân loại rác',
    video_url: 'https://www.youtube.com/watch?v=yXDndJJgDUY',
    mo_ta: 'Chúng mình cùng phân biệt các nhóm rác: Rác hữu cơ, Rác tái chế và Rác còn lại để bỏ đúng thùng nhé!',
    dang_hien_thi: true,
    created_at: 1730000006000,
  },
  {
    id: 'seed-vid-k1',
    tieu_de: 'Bài học Khối 1: Bỏ rác đúng nơi quy định – Giữ lớp học sạch đẹp',
    khoi_lop: '1',
    chu_de: '♻️ Phân loại rác',
    video_url: 'https://www.youtube.com/watch?v=q5Os_YYGEgY',
    mo_ta: 'Các em học sinh Khối 1 nhớ không vứt giấy vụn, vỏ hộp sữa ra sân trường hay ngăn bàn nhé!',
    dang_hien_thi: true,
    created_at: 1730000005000,
  },
  {
    id: 'seed-vid-k2',
    tieu_de: 'Bài học Khối 2: Dạy bé biết tiết kiệm nước & bảo vệ nguồn nước sạch',
    khoi_lop: '2',
    chu_de: '💡 Tiết kiệm điện nước',
    video_url: 'https://www.youtube.com/watch?v=TDYS7v1OhuU',
    mo_ta: 'Khóa chặt vòi nước sau khi rửa tay và tắt đèn, quạt khi ra khỏi phòng giúp bảo vệ tài nguyên thiên nhiên.',
    dang_hien_thi: true,
    created_at: 1730000004000,
  },
  {
    id: 'seed-vid-k3',
    tieu_de: 'Bài học Khối 3: Giữ gìn vệ sinh môi trường xung quanh em',
    khoi_lop: '3',
    chu_de: '🏫 Hoạt động trường mình',
    video_url: 'https://www.youtube.com/watch?v=Xs-OnTNuUXQ',
    mo_ta: 'Mỗi hành động nhỏ như nhặt rác trên sân trường, giữ vệ sinh góc học tập đều góp phần làm trường mình xanh - sạch - đẹp!',
    dang_hien_thi: true,
    created_at: 1730000003000,
  },
  {
    id: 'seed-vid-k4',
    tieu_de: 'Bài học Khối 4: Phim hoạt hình tuyên truyền trồng & bảo vệ cây xanh',
    khoi_lop: '4',
    chu_de: '🌳 Trồng cây & Thiên nhiên',
    video_url: 'https://www.youtube.com/watch?v=SuDmqT4amPc',
    mo_ta: 'Cây xanh là lá phổi xanh hấp thụ khí CO₂ và tỏa ra khí Oxy mát lành. Cùng chăm sóc cây xanh ở trường mỗi ngày!',
    dang_hien_thi: true,
    created_at: 1730000002000,
  },
  {
    id: 'seed-vid-k5',
    tieu_de: 'Bài học Khối 5: Tìm hiểu tác hại của rác thải nhựa trong 6 phút',
    khoi_lop: '5',
    chu_de: '🛍️ Giảm rác thải nhựa',
    video_url: 'https://www.youtube.com/watch?v=BujzV_R60us',
    mo_ta: 'Túi nilon và đồ nhựa dùng 1 lần mất hàng trăm năm mới phân hủy. Hãy mang bình nước cá nhân và túi vải khi đi học nhé!',
    dang_hien_thi: true,
    created_at: 1730000001000,
  },
]

/**
 * Tách Khối lớp ('1'..'5') từ tên lớp của học sinh (VD: '3A' -> '3', '2/1' -> '2')
 */
export function getStudentGrade(lop) {
  const str = String(lop || '').trim()
  const match = str.match(/([1-5])/)
  return match ? match[1] : null
}

/**
 * Phân tích URL video (YouTube, YouTube Shorts, Google Drive, hoặc file MP4 trực tiếp)
 */
export function parseVideoSource(url) {
  const raw = String(url || '').trim()
  if (!raw) {
    return { type: 'direct', embedUrl: '', thumbnailUrl: '' }
  }

  // 1. YouTube (watch?v=, youtu.be/, shorts/, embed/)
  const ytMatch = raw.match(
    /(?:youtube\.com\/(?:watch\?v=|embed\/|shorts\/)|youtu\.be\/)([a-zA-Z0-9_-]{11})/,
  )
  if (ytMatch) {
    const videoId = ytMatch[1]
    return {
      type: 'youtube',
      videoId,
      embedUrl: `https://www.youtube.com/embed/${videoId}?rel=0&modestbranding=1`,
      thumbnailUrl: `https://img.youtube.com/vi/${videoId}/hqdefault.jpg`,
    }
  }

  // 2. Google Drive (/file/d/ID/view)
  const driveMatch = raw.match(/drive\.google\.com\/file\/d\/([a-zA-Z0-9_-]+)/)
  if (driveMatch) {
    const fileId = driveMatch[1]
    return {
      type: 'drive',
      fileId,
      embedUrl: `https://drive.google.com/file/d/${fileId}/preview`,
      thumbnailUrl: '',
    }
  }

  // 3. File video trực tiếp (.mp4, .webm, blob, Supabase Storage)
  return {
    type: 'direct',
    embedUrl: raw,
    thumbnailUrl: '',
  }
}

export function isEncodedVideoRewardRow(row) {
  if (!row) return false
  return (
    String(row.ten_qua || '').startsWith(VIDEO_PREFIX) ||
    String(row.mo_ta || '').startsWith(META_PREFIX)
  )
}

function decodeRewardRowToVideo(row) {
  let meta = {}
  const rawDesc = String(row.mo_ta || '')
  if (rawDesc.startsWith(META_PREFIX)) {
    try {
      meta = JSON.parse(rawDesc.slice(META_PREFIX.length))
    } catch {
      meta = {}
    }
  }
  const cleanTitle = String(row.ten_qua || '').replace(/^\[VIDEO\]\s*/, '')
  return {
    id: row.id,
    tieu_de: meta.tieu_de || cleanTitle || 'Video Môi Trường',
    khoi_lop: meta.khoi_lop || 'all',
    chu_de: meta.chu_de || '♻️ Phân loại rác',
    video_url: row.hinh_anh || meta.video_url || '',
    mo_ta: meta.mo_ta || '',
    dang_hien_thi: meta.dang_hien_thi ?? true,
    created_at: meta.created_at || Date.now(),
  }
}

function encodeVideoToRewardPayload(video) {
  const title = String(video.tieu_de || 'Video Môi Trường').trim()
  const meta = {
    tieu_de: title,
    khoi_lop: video.khoi_lop || 'all',
    chu_de: video.chu_de || '♻️ Phân loại rác',
    mo_ta: String(video.mo_ta || '').trim(),
    dang_hien_thi: video.dang_hien_thi ?? true,
    created_at: video.created_at || Date.now(),
  }
  return {
    ten_qua: `${VIDEO_PREFIX}${title}`.slice(0, 120),
    hinh_anh: String(video.video_url || '').trim(),
    gia_xu: 999999,
    so_luong_ton: 0,
    dang_hoat_dong: true,
    mo_ta: `${META_PREFIX}${JSON.stringify(meta)}`,
  }
}

function loadLocalVideos() {
  try {
    const raw = localStorage.getItem(LOCAL_VIDEO_KEY)
    if (raw) {
      const parsed = JSON.parse(raw)
      if (Array.isArray(parsed) && parsed.length > 0) return parsed
    }
  } catch {
    /* ignore */
  }
  localStorage.setItem(LOCAL_VIDEO_KEY, JSON.stringify(DEFAULT_VIDEOS))
  return [...DEFAULT_VIDEOS]
}

function saveLocalVideos(list) {
  try {
    localStorage.setItem(LOCAL_VIDEO_KEY, JSON.stringify(list))
  } catch {
    /* ignore */
  }
}

/**
 * Lấy danh sách Video Xanh (đồng bộ từ Supabase + bộ video mẫu theo khối)
 */
export async function layDanhSachVideo({ includeHidden = false } = {}) {
  if (!supabase) {
    const list = loadLocalVideos()
    return includeHidden ? list : list.filter((v) => v.dang_hien_thi !== false)
  }

  try {
    const { data, error } = await supabase
      .from('rewards')
      .select('id, ten_qua, hinh_anh, mo_ta, dang_hoat_dong')
      .like('mo_ta', `${META_PREFIX}%`)

    if (!error && Array.isArray(data)) {
      const cloudVideos = data.map(decodeRewardRowToVideo)
      // Nếu trên Supabase chưa có video nào do giáo viên đăng, tự động khởi tạo bộ video mẫu lên Supabase
      if (cloudVideos.length === 0) {
        return includeHidden
          ? DEFAULT_VIDEOS
          : DEFAULT_VIDEOS.filter((v) => v.dang_hien_thi !== false)
      }
      const sorted = cloudVideos.sort((a, b) => (b.created_at || 0) - (a.created_at || 0))
      return includeHidden ? sorted : sorted.filter((v) => v.dang_hien_thi !== false)
    }
  } catch {
    /* fallback to local */
  }

  const fallback = loadLocalVideos()
  return includeHidden ? fallback : fallback.filter((v) => v.dang_hien_thi !== false)
}

/**
 * Tải file video (.mp4 / .webm) lên Supabase Storage (hoặc chuyển sang Data URL nếu clip ngắn)
 */
export async function taiFileVideoLen(file) {
  if (!file) throw new Error('Vui lòng chọn file video.')
  const maxMb = 45
  if (file.size > maxMb * 1024 * 1024) {
    throw new Error(`File video quá lớn (tối đa ${maxMb}MB). Cô nên dán link YouTube hoặc Google Drive để phát mượt nhất nhé!`)
  }

  if (supabase) {
    const ext = (file.name.split('.').pop() || 'mp4').toLowerCase()
    const fileName = `vid_${Date.now()}_${Math.random().toString(36).slice(2, 7)}.${ext}`

    // Thử tải lên bucket 'eco-videos'
    let { error: upErr } = await supabase.storage
      .from('eco-videos')
      .upload(fileName, file, { cacheControl: '3600', upsert: false })

    if (upErr) {
      // Thử khởi tạo bucket công khai nếu chưa có
      await supabase.storage.createBucket('eco-videos', { public: true }).catch(() => {})
      const retry = await supabase.storage
        .from('eco-videos')
        .upload(fileName, file, { cacheControl: '3600', upsert: false })
      upErr = retry.error
    }

    if (!upErr) {
      const { data: pub } = supabase.storage.from('eco-videos').getPublicUrl(fileName)
      if (pub?.publicUrl) return pub.publicUrl
    }
  }

  // Dự phòng cho file video ngắn (<= 4MB) khi chưa cấu hình bucket Storage
  if (file.size <= 4 * 1024 * 1024) {
    return new Promise((resolve, reject) => {
      const reader = new FileReader()
      reader.onload = () => resolve(reader.result)
      reader.onerror = () => reject(new Error('Không thể đọc file video này.'))
      reader.readAsDataURL(file)
    })
  }

  throw new Error(
    'Chưa bật kho lưu trữ file lớn trên Supabase Storage. Cô hãy dán link YouTube hoặc Google Drive của video để sử dụng ngay không giới hạn dung lượng nhé!',
  )
}

/**
 * Giáo viên / Admin lưu (thêm mới hoặc cập nhật) Video Xanh
 */
export async function luuVideoXanh(videoData) {
  const cleanTitle = String(videoData.tieu_de || '').trim()
  const cleanUrl = String(videoData.video_url || '').trim()
  if (!cleanTitle) throw new Error('Vui lòng nhập tiêu đề video.')
  if (!cleanUrl) throw new Error('Vui lòng dán đường link hoặc tải file video lên.')

  if (!supabase) {
    const list = loadLocalVideos()
    if (videoData.id) {
      const idx = list.findIndex((v) => v.id === videoData.id)
      if (idx >= 0) {
        list[idx] = { ...list[idx], ...videoData, tieu_de: cleanTitle, video_url: cleanUrl }
        saveLocalVideos(list)
        return list[idx]
      }
    }
    const created = {
      id: `vid_${Date.now()}`,
      tieu_de: cleanTitle,
      khoi_lop: videoData.khoi_lop || 'all',
      chu_de: videoData.chu_de || TOPIC_OPTIONS[0],
      video_url: cleanUrl,
      mo_ta: String(videoData.mo_ta || '').trim(),
      dang_hien_thi: videoData.dang_hien_thi ?? true,
      created_at: Date.now(),
    }
    list.unshift(created)
    saveLocalVideos(list)
    return created
  }

  // Kiểm tra nếu kho Supabase đang rỗng (đang hiển thị DEFAULT_VIDEOS) thì đồng bộ DEFAULT_VIDEOS lên trước
  const { data: existingRows } = await supabase
    .from('rewards')
    .select('id, ten_qua, hinh_anh, mo_ta')
    .like('mo_ta', `${META_PREFIX}%`)

  if (!existingRows || existingRows.length === 0) {
    for (const defVid of DEFAULT_VIDEOS) {
      if (videoData.id === defVid.id) continue
      const payload = encodeVideoToRewardPayload(defVid)
      await supabase.from('rewards').insert([payload])
    }
  }

  const payload = encodeVideoToRewardPayload({
    ...videoData,
    tieu_de: cleanTitle,
    video_url: cleanUrl,
  })

  if (videoData.id && !String(videoData.id).startsWith('seed-vid-')) {
    const { data: updated, error } = await supabase
      .from('rewards')
      .update(payload)
      .eq('id', videoData.id)
      .select()
      .single()

    if (error) throw new Error(error.message || 'Không thể cập nhật video.')
    return decodeRewardRowToVideo(updated)
  } else {
    const { data: created, error } = await supabase
      .from('rewards')
      .insert([payload])
      .select()
      .single()

    if (error) throw new Error(error.message || 'Không thể đăng video mới.')
    return decodeRewardRowToVideo(created)
  }
}

/**
 * Giáo viên / Admin xóa Video Xanh
 */
export async function xoaVideoXanh(videoId) {
  if (!supabase) {
    const list = loadLocalVideos().filter((v) => v.id !== videoId)
    saveLocalVideos(list)
    return { success: true }
  }

  // Nếu đang ở trạng thái seed mặc định và giáo viên xóa 1 video mẫu, đồng bộ các video mẫu còn lại lên Supabase
  if (String(videoId).startsWith('seed-vid-')) {
    const { data: existingRows } = await supabase
      .from('rewards')
      .select('id')
      .like('mo_ta', `${META_PREFIX}%`)

    if (!existingRows || existingRows.length === 0) {
      for (const defVid of DEFAULT_VIDEOS) {
        if (defVid.id === videoId) continue
        await supabase.from('rewards').insert([encodeVideoToRewardPayload(defVid)])
      }
    }
    return { success: true }
  }

  const { error } = await supabase.from('rewards').delete().eq('id', videoId)
  if (error) throw new Error(error.message || 'Không thể xóa video này.')
  return { success: true }
}

/**
 * Kiểm tra danh sách ID video học sinh đã xem & nhận thưởng
 */
export function getWatchedVideoIds(userId) {
  if (!userId) return []
  try {
    const raw = localStorage.getItem(`${WATCHED_PREFIX}${userId}`)
    return raw ? JSON.parse(raw) : []
  } catch {
    return []
  }
}

export function markVideoWatched(userId, videoId) {
  if (!userId || !videoId) return
  try {
    const current = getWatchedVideoIds(userId)
    if (!current.includes(videoId)) {
      current.push(videoId)
      localStorage.setItem(`${WATCHED_PREFIX}${userId}`, JSON.stringify(current))
    }
  } catch {
    /* ignore */
  }
}

/**
 * Bắt đầu phiên xem video (dùng để xác thực thời gian xem >= 10s trên server trước khi cộng +3 XP & +3 Xu)
 */
export async function batDauXemVideo() {
  return batDauGame('trash_sorting')
}

/**
 * Hoàn thành xem video mới -> Cộng +3 XP & +3 Xu Xanh
 */
export async function nhanThuongXemVideo(sessionId, userId, videoId) {
  const res = await nopKetQuaGame(sessionId, VIDEO_REWARD_POINTS)
  markVideoWatched(userId, videoId)
  return res
}
