import { useCallback, useEffect, useState } from 'react'
import { useToast } from '../../context/ToastContext'
import { usePlayer } from '../../context/PlayerContext'
import {
  GRADE_OPTIONS,
  layDanhSachVideo,
  luuVideoXanh,
  parseVideoSource,
  taiFileVideoLen,
  TOPIC_OPTIONS,
  xoaVideoXanh,
} from '../../services/videoService'
import Modal from '../../components/Modal'
import { sfx } from '../../utils/sfx'

const GRADE_LABEL_MAP = Object.fromEntries(GRADE_OPTIONS.map((g) => [g.id, g.label]))

export default function ManageVideos() {
  const { user } = usePlayer()
  const toast = useToast()
  const [items, setItems] = useState([])
  const [loading, setLoading] = useState(true)
  const [filterKhoi, setFilterKhoi] = useState('all_filter')
  const [editItem, setEditItem] = useState(null)
  const [previewItem, setPreviewItem] = useState(null)
  const [uploadMode, setUploadMode] = useState('link') // 'link' | 'file'
  const [uploadingFile, setUploadingFile] = useState(false)
  const [busy, setBusy] = useState(false)

  const canManage = user?.vai_tro === 'admin' || user?.vai_tro === 'teacher'

  const load = useCallback(async () => {
    try {
      const res = await layDanhSachVideo({ includeHidden: true })
      setItems(res)
    } catch (e) {
      toast(e.message, 'error')
    } finally {
      setLoading(false)
    }
  }, [toast])

  useEffect(() => {
    load()
  }, [load])

  const openNew = () => {
    setUploadMode('link')
    setEditItem({
      id: null,
      tieu_de: '',
      khoi_lop: 'all',
      chu_de: TOPIC_OPTIONS[0],
      video_url: '',
      mo_ta: '',
      dang_hien_thi: true,
    })
  }

  const openEdit = (item) => {
    setUploadMode('link')
    setEditItem({ ...item })
  }

  const handleFileChange = async (e) => {
    const file = e.target.files?.[0]
    if (!file) return
    setUploadingFile(true)
    try {
      const publicUrl = await taiFileVideoLen(file)
      setEditItem((prev) => ({
        ...prev,
        video_url: publicUrl,
        tieu_de: prev.tieu_de || file.name.replace(/\.[^/.]+$/, ''),
      }))
      toast('Đã tải file video lên thành công!', 'success')
    } catch (err) {
      toast(err.message, 'error')
    } finally {
      setUploadingFile(false)
    }
  }

  const handleSave = async (e) => {
    e.preventDefault()
    if (!editItem) return
    setBusy(true)
    try {
      await luuVideoXanh(editItem)
      sfx.win()
      toast(editItem.id ? 'Đã cập nhật video thành công!' : 'Đã đăng video mới cho học sinh!', 'success')
      setEditItem(null)
      load()
    } catch (err) {
      toast(err.message, 'error')
    } finally {
      setBusy(false)
    }
  }

  const handleDelete = async (vid) => {
    if (!window.confirm(`Xóa video "${vid.tieu_de}" khỏi thư viện?`)) return
    setBusy(true)
    try {
      await xoaVideoXanh(vid.id)
      toast('Đã xóa video khỏi thư viện.', 'info')
      load()
    } catch (err) {
      toast(err.message, 'error')
    } finally {
      setBusy(false)
    }
  }

  const filteredItems = items.filter((it) => {
    if (filterKhoi === 'all_filter') return true
    return it.khoi_lop === filterKhoi
  })

  return (
    <div className="videos-admin-page">
      <header className="t-header">
        <div className="t-header__title">
          <h1>🎬 Quản Lý Thư Viện Video Bảo Vệ Môi Trường</h1>
          <p>
            Đăng tải video hoạt hình, bài giảng sống xanh phân theo từng Khối lớp (Khối 1 → 5 & Toàn trường) cho học sinh xem.
          </p>
        </div>

        <div className="t-header__stats" style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
          {canManage && (
            <button id="btn-add-video" className="btn btn--primary btn--sm" onClick={openNew}>
              ➕ Đăng Video Mới
            </button>
          )}
          <div className="stat-badge">
            <span className="stat-num">{items.length}</span>
            <span className="stat-text">Video</span>
          </div>
        </div>
      </header>

      {/* Thanh lọc theo Khối lớp */}
      <div className="t-toolbar" style={{ display: 'flex', flexWrap: 'wrap', gap: '8px' }}>
        <button
          type="button"
          className={`btn btn--sm ${filterKhoi === 'all_filter' ? 'btn--primary' : 'btn--ghost'}`}
          onClick={() => setFilterKhoi('all_filter')}
        >
          📚 Tất cả ({items.length})
        </button>
        {GRADE_OPTIONS.map((g) => {
          const count = items.filter((i) => i.khoi_lop === g.id).length
          return (
            <button
              key={g.id}
              type="button"
              className={`btn btn--sm ${filterKhoi === g.id ? 'btn--primary' : 'btn--ghost'}`}
              onClick={() => setFilterKhoi(g.id)}
            >
              {g.label} ({count})
            </button>
          )
        })}
      </div>

      <div className="t-card">
        {loading ? (
          <div className="t-empty">
            <div className="spinner" />
            <p>Đang tải danh sách video...</p>
          </div>
        ) : filteredItems.length === 0 ? (
          <div className="t-empty" style={{ padding: '44px 16px', textAlign: 'center' }}>
            <div style={{ fontSize: '3rem', marginBottom: '10px' }}>🎬</div>
            <h3>Chưa có video nào trong khối này</h3>
            <p style={{ color: 'var(--ink-500)', margin: '6px 0 16px' }}>
              Thầy cô hãy bấm nút <b>&ldquo;➕ Đăng Video Mới&rdquo;</b> để thêm video bài học môi trường cho các em nhé!
            </p>
            {canManage && (
              <button className="btn btn--primary" onClick={openNew}>
                ➕ Đăng Video Đầu Tiên
              </button>
            )}
          </div>
        ) : (
          <table className="t-table" id="videos-table">
            <thead>
              <tr>
                <th>Xem thử</th>
                <th>Tiêu đề & Bài học</th>
                <th>Khối lớp</th>
                <th>Chủ đề</th>
                <th>Trạng thái</th>
                {canManage && <th style={{ textAlign: 'right' }}>Thao tác</th>}
              </tr>
            </thead>
            <tbody>
              {filteredItems.map((vid) => {
                const parsed = parseVideoSource(vid.video_url)
                return (
                  <tr key={vid.id}>
                    <td style={{ width: '110px' }}>
                      <button
                        type="button"
                        onClick={() => setPreviewItem(vid)}
                        style={{
                          position: 'relative',
                          width: '96px',
                          height: '56px',
                          borderRadius: '10px',
                          overflow: 'hidden',
                          border: '2px solid #86efac',
                          background: '#064e3b',
                          cursor: 'pointer',
                          padding: 0,
                          display: 'grid',
                          placeItems: 'center',
                        }}
                        title="Bấm để xem thử video"
                      >
                        {parsed.thumbnailUrl && (
                          <img
                            src={parsed.thumbnailUrl}
                            alt=""
                            style={{ width: '100%', height: '100%', objectFit: 'cover' }}
                          />
                        )}
                        <span
                          style={{
                            position: 'absolute',
                            width: '26px',
                            height: '26px',
                            borderRadius: '50%',
                            background: 'rgba(22, 163, 74, 0.92)',
                            color: '#fff',
                            display: 'grid',
                            placeItems: 'center',
                            fontSize: '0.75rem',
                            border: '1.5px solid #fff',
                          }}
                        >
                          ▶
                        </span>
                      </button>
                    </td>
                    <td>
                      <b style={{ fontSize: '0.96rem', color: 'var(--ink-900)' }}>{vid.tieu_de}</b>
                      {vid.mo_ta && (
                        <div style={{ fontSize: '0.8rem', color: 'var(--ink-500)', maxWidth: '380px', marginTop: '3px' }}>
                          {vid.mo_ta}
                        </div>
                      )}
                    </td>
                    <td>
                      <span className="chip chip--green">
                        {GRADE_LABEL_MAP[vid.khoi_lop] || `Khối ${vid.khoi_lop}`}
                      </span>
                    </td>
                    <td>
                      <span className="tag tag--grey">{vid.chu_de}</span>
                    </td>
                    <td>
                      {vid.dang_hien_thi !== false ? (
                        <span className="chip chip--green">Đang hiển thị</span>
                      ) : (
                        <span className="chip chip--grey">Đang ẩn</span>
                      )}
                    </td>
                    {canManage && (
                      <td style={{ textAlign: 'right' }}>
                        <div style={{ display: 'inline-flex', gap: '6px' }}>
                          <button
                            type="button"
                            className="btn btn--sm btn--ghost"
                            onClick={() => setPreviewItem(vid)}
                          >
                            ▶ Xem
                          </button>
                          <button
                            type="button"
                            className="btn btn--sm btn--ghost"
                            onClick={() => openEdit(vid)}
                          >
                            ✏️ Sửa
                          </button>
                          <button
                            type="button"
                            className="btn btn--sm btn--ghost"
                            style={{ color: 'var(--coral-500)' }}
                            onClick={() => handleDelete(vid)}
                          >
                            🗑️
                          </button>
                        </div>
                      </td>
                    )}
                  </tr>
                )
              })}
            </tbody>
          </table>
        )}
      </div>

      {/* Modal Đăng / Chỉnh sửa Video */}
      <Modal open={!!editItem} onClose={() => !busy && !uploadingFile && setEditItem(null)}>
        {editItem && (
          <form
            className="modal__content"
            onSubmit={handleSave}
            style={{ width: '100%', maxWidth: '480px', textAlign: 'left', alignItems: 'stretch' }}
          >
            <h2 style={{ textAlign: 'center' }}>
              {editItem.id ? '✏️ Chỉnh Sửa Video Xanh' : '🎬 Đăng Video Bảo Vệ Môi Trường'}
            </h2>

            <div style={{ display: 'flex', flexDirection: 'column', gap: '12px', marginTop: '12px' }}>
              <label className="field">
                <span className="field__label">Tiêu đề video bài học:</span>
                <input
                  className="field__input"
                  placeholder="VD: Hướng dẫn phân loại rác tại trường Tiểu học..."
                  value={editItem.tieu_de}
                  onChange={(e) => setEditItem({ ...editItem, tieu_de: e.target.value })}
                  required
                />
              </label>

              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1.2fr', gap: '10px' }}>
                <label className="field">
                  <span className="field__label">Dành cho Khối lớp:</span>
                  <select
                    className="field__input"
                    style={{ padding: '10px' }}
                    value={editItem.khoi_lop}
                    onChange={(e) => setEditItem({ ...editItem, khoi_lop: e.target.value })}
                  >
                    {GRADE_OPTIONS.map((g) => (
                      <option key={g.id} value={g.id}>
                        {g.label}
                      </option>
                    ))}
                  </select>
                </label>

                <label className="field">
                  <span className="field__label">Chủ đề môi trường:</span>
                  <select
                    className="field__input"
                    style={{ padding: '10px' }}
                    value={editItem.chu_de}
                    onChange={(e) => setEditItem({ ...editItem, chu_de: e.target.value })}
                  >
                    {TOPIC_OPTIONS.map((t) => (
                      <option key={t} value={t}>
                        {t}
                      </option>
                    ))}
                  </select>
                </label>
              </div>

              {/* Chọn cách đưa video lên: Dán link hoặc Tải file */}
              <div>
                <span className="field__label">Nguồn Video:</span>
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '8px', marginTop: '6px' }}>
                  <button
                    type="button"
                    className={`btn btn--sm ${uploadMode === 'link' ? 'btn--primary' : 'btn--ghost'}`}
                    onClick={() => setUploadMode('link')}
                  >
                    🔗 Dán link YouTube / Drive
                  </button>
                  <button
                    type="button"
                    className={`btn btn--sm ${uploadMode === 'file' ? 'btn--primary' : 'btn--ghost'}`}
                    onClick={() => setUploadMode('file')}
                  >
                    📁 Tải file MP4 từ máy
                  </button>
                </div>
              </div>

              {uploadMode === 'link' ? (
                <label className="field">
                  <span className="field__label">Đường link Video (YouTube, Google Drive hoặc link .mp4):</span>
                  <input
                    className="field__input"
                    placeholder="https://www.youtube.com/watch?v=..."
                    value={editItem.video_url}
                    onChange={(e) => setEditItem({ ...editItem, video_url: e.target.value })}
                    required
                  />
                </label>
              ) : (
                <div
                  style={{
                    padding: '14px',
                    borderRadius: '14px',
                    border: '2px dashed #10b981',
                    background: '#f0fdf4',
                    textAlign: 'center',
                  }}
                >
                  <input
                    type="file"
                    accept="video/mp4,video/webm,video/quicktime"
                    onChange={handleFileChange}
                    disabled={uploadingFile}
                    style={{ fontSize: '0.86rem', width: '100%' }}
                  />
                  <p style={{ fontSize: '0.76rem', color: '#047857', margin: '8px 0 0', lineHeight: 1.4 }}>
                    {uploadingFile
                      ? '⏳ Đang tải video lên hệ thống...'
                      : editItem.video_url
                        ? '✅ Đã gắn nguồn video thành công!'
                        : '💡 Mẹo: Với video dài hoặc dung lượng lớn, cô nên đăng lên YouTube / Google Drive rồi dán link để phát nhanh và không giới hạn bộ nhớ!'}
                  </p>
                </div>
              )}

              <label className="field">
                <span className="field__label">Tóm tắt bài học rút ra cho học sinh:</span>
                <input
                  className="field__input"
                  placeholder="VD: Nhớ phân loại rác đúng thùng và tắt điện khi ra khỏi lớp nhé!"
                  value={editItem.mo_ta}
                  onChange={(e) => setEditItem({ ...editItem, mo_ta: e.target.value })}
                />
              </label>

              <label style={{ display: 'flex', alignItems: 'center', gap: '10px', cursor: 'pointer', margin: '4px 0' }}>
                <input
                  type="checkbox"
                  style={{ width: '18px', height: '18px' }}
                  checked={editItem.dang_hien_thi !== false}
                  onChange={(e) => setEditItem({ ...editItem, dang_hien_thi: e.target.checked })}
                />
                <span style={{ fontWeight: 700 }}>Hiển thị video này cho học sinh xem</span>
              </label>
            </div>

            <div className="modal__actions" style={{ marginTop: '18px' }}>
              <button
                type="button"
                className="btn btn--ghost"
                onClick={() => setEditItem(null)}
                disabled={busy || uploadingFile}
              >
                Hủy
              </button>
              <button
                id="btn-save-video"
                type="submit"
                className="btn btn--primary"
                disabled={busy || uploadingFile || !editItem.video_url}
              >
                {busy ? 'Đang lưu...' : 'Lưu Video'}
              </button>
            </div>
          </form>
        )}
      </Modal>

      {/* Modal Xem Thử Video */}
      <Modal open={!!previewItem} onClose={() => setPreviewItem(null)}>
        {previewItem && (() => {
          const parsed = parseVideoSource(previewItem.video_url)
          return (
            <div style={{ width: '100%', maxWidth: '640px', textAlign: 'left' }}>
              <div style={{ display: 'flex', gap: '8px', marginBottom: '6px' }}>
                <span className="chip chip--green">
                  {GRADE_LABEL_MAP[previewItem.khoi_lop] || `Khối ${previewItem.khoi_lop}`}
                </span>
                <span className="chip chip--sun">{previewItem.chu_de}</span>
              </div>
              <h2 style={{ fontSize: '1.15rem', marginBottom: '12px' }}>{previewItem.tieu_de}</h2>

              <div
                style={{
                  width: '100%',
                  aspectRatio: '16 / 9',
                  borderRadius: '14px',
                  overflow: 'hidden',
                  background: '#0f172a',
                  marginBottom: '12px',
                }}
              >
                {parsed.type === 'youtube' || parsed.type === 'drive' ? (
                  <iframe
                    src={parsed.embedUrl}
                    title={previewItem.tieu_de}
                    style={{ width: '100%', height: '100%', border: 0 }}
                    allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                    allowFullScreen
                  />
                ) : (
                  <video
                    src={parsed.embedUrl}
                    controls
                    autoPlay
                    style={{ width: '100%', height: '100%', display: 'block' }}
                  />
                )}
              </div>

              {previewItem.mo_ta && (
                <p style={{ fontSize: '0.88rem', color: 'var(--ink-600)', marginBottom: '14px' }}>
                  <b>🌱 Bài học:</b> {previewItem.mo_ta}
                </p>
              )}

              <div style={{ textAlign: 'right' }}>
                <button type="button" className="btn btn--primary" onClick={() => setPreviewItem(null)}>
                  Đóng xem thử
                </button>
              </div>
            </div>
          )
        })()}
      </Modal>
    </div>
  )
}
