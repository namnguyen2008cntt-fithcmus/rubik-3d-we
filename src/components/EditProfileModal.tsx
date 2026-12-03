import type { User } from '@supabase/supabase-js'
import {
  AlertCircle,
  Camera,
  Check,
  Clock,
  ImagePlus,
  Loader2,
  Lock,
  RotateCcw,
  Sparkles,
  Upload,
  UserCheck,
  X,
} from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import type { ChangeEvent, FormEvent } from 'react'
import {
  MAX_DISPLAY_NAME_LENGTH,
  MIN_DISPLAY_NAME_LENGTH,
  NAME_CHANGE_COOLDOWN_MS,
  PRESET_GAME_AVATARS,
  getGoogleOriginalAvatarUrl,
  getNameCooldownState,
  prepareAvatarImageFile,
  sanitizeDisplayName,
  updatePlayerProfileRpc,
  uploadAvatarBlobToStorage,
  validateDisplayName,
} from '../lib/profileEditor'
import type { PreparedAvatarUpload } from '../lib/profileEditor'
import { soundManager } from '../lib/sound'
import type { PlayerProfile } from '../lib/supabase'

interface EditProfileModalProps {
  isOpen: boolean
  user: User
  profile: PlayerProfile
  onClose: () => void
  onSaved: (updatedProfile: PlayerProfile) => Promise<void> | void
}

export function EditProfileModal({
  isOpen,
  user,
  profile,
  onClose,
  onSaved,
}: EditProfileModalProps) {
  const [nameInput, setNameInput] = useState<string>(profile.displayName)
  const [selectedAvatarUrl, setSelectedAvatarUrl] = useState<string | null>(profile.avatarUrl)
  const [pendingUpload, setPendingUpload] = useState<PreparedAvatarUpload | null>(null)
  const [overrideLastChangeIso, setOverrideLastChangeIso] = useState<string | null>(null)

  const [nowMs, setNowMs] = useState<number>(0)
  const [isProcessingFile, setIsProcessingFile] = useState<boolean>(false)
  const [isSaving, setIsSaving] = useState<boolean>(false)
  const [errorMsg, setErrorMsg] = useState<string | null>(null)

  const fileInputRef = useRef<HTMLInputElement | null>(null)
  const latestProfileRef = useRef<PlayerProfile>(profile)

  useEffect(() => {
    latestProfileRef.current = profile
  }, [profile])

  // Đồng bộ lại dữ liệu mỗi khi mở hộp thoại chỉnh sửa
  useEffect(() => {
    if (!isOpen) return

    const syncId = window.setTimeout(() => {
      const cur = latestProfileRef.current
      setNameInput(cur.displayName)
      setSelectedAvatarUrl(cur.avatarUrl)
      setPendingUpload(null)
      setOverrideLastChangeIso(null)
      setErrorMsg(null)
      setNowMs(Date.now())
    }, 0)

    const intervalId = window.setInterval(() => {
      setNowMs(Date.now())
    }, 1000)

    return () => {
      window.clearTimeout(syncId)
      window.clearInterval(intervalId)
    }
  }, [isOpen])

  // Hỗ trợ bấm phím Escape để đóng nhanh hộp thoại
  useEffect(() => {
    if (!isOpen) return
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !isSaving) {
        onClose()
      }
    }
    window.addEventListener('keydown', handleKeyDown)
    return () => window.removeEventListener('keydown', handleKeyDown)
  }, [isOpen, isSaving, onClose])

  if (!isOpen) return null

  const effectiveLastNameChangeAt = overrideLastChangeIso ?? profile.lastNameChangeAt
  const cooldown =
    effectiveLastNameChangeAt && nowMs === 0
      ? {
          canChangeName: false,
          remainingMs: NAME_CHANGE_COOLDOWN_MS,
          unlockAtIso: null,
          formattedRemaining: 'đang tính thời gian...',
          formattedUnlockDate: null,
        }
      : getNameCooldownState(effectiveLastNameChangeAt, nowMs)

  const googleAvatarUrl = getGoogleOriginalAvatarUrl(user)
  const previewAvatarUrl = pendingUpload ? pendingUpload.previewUrl : selectedAvatarUrl

  const cleanedName = sanitizeDisplayName(nameInput)
  const cleanedCurrentName = sanitizeDisplayName(profile.displayName)
  const isNameModified = cooldown.canChangeName && cleanedName !== cleanedCurrentName
  const isAvatarModified =
    pendingUpload !== null || (selectedAvatarUrl ?? null) !== (profile.avatarUrl ?? null)

  const nameValidationErr = isNameModified ? validateDisplayName(nameInput) : null
  const canSubmit =
    !isSaving &&
    !isProcessingFile &&
    (isAvatarModified || (isNameModified && !nameValidationErr))

  const initialLetter = (cleanedName || profile.displayName || 'U')
    .trim()
    .charAt(0)
    .toUpperCase()

  const handleChooseFile = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    e.target.value = ''
    if (!file) return

    setErrorMsg(null)
    setIsProcessingFile(true)
    try {
      const prepared = await prepareAvatarImageFile(file)
      setPendingUpload(prepared)
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? err.message : 'Không thể xử lý tệp ảnh vừa chọn.',
      )
    } finally {
      setIsProcessingFile(false)
    }
  }

  const handlePickPresetAvatar = (presetUrl: string) => {
    setErrorMsg(null)
    setPendingUpload(null)
    setSelectedAvatarUrl(presetUrl)
  }

  const handleRestoreGoogleAvatar = () => {
    if (!googleAvatarUrl) return
    setErrorMsg(null)
    setPendingUpload(null)
    setSelectedAvatarUrl(googleAvatarUrl)
  }

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault()
    if (!canSubmit) return

    if (isNameModified && nameValidationErr) {
      setErrorMsg(nameValidationErr)
      return
    }

    setErrorMsg(null)
    setIsSaving(true)

    try {
      let finalAvatarUrl = selectedAvatarUrl
      if (pendingUpload) {
        finalAvatarUrl = await uploadAvatarBlobToStorage(
          user.id,
          pendingUpload.blob,
          pendingUpload.mimeType,
        )
      }

      const targetName = cooldown.canChangeName ? cleanedName : profile.displayName

      const res = await updatePlayerProfileRpc({
        user,
        currentProfile: profile,
        newNameInput: targetName,
        newAvatarUrl: finalAvatarUrl,
      })

      if (!res.ok || !res.updatedProfile) {
        if (res.reason === 'name_cooldown') {
          if (res.unlockAtIso) {
            const inferredStartMs =
              new Date(res.unlockAtIso).getTime() - NAME_CHANGE_COOLDOWN_MS
            if (!Number.isNaN(inferredStartMs)) {
              setOverrideLastChangeIso(new Date(inferredStartMs).toISOString())
            }
          }
          setNameInput(profile.displayName)
        }
        setErrorMsg(res.errorMessage ?? 'Không thể lưu thay đổi hồ sơ.')
        return
      }

      soundManager.playSolvedChime()
      await onSaved(res.updatedProfile)
      onClose()
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? err.message : 'Đã xảy ra lỗi khi cập nhật hồ sơ.',
      )
    } finally {
      setIsSaving(false)
    }
  }

  const isRestoredToGoogle =
    !pendingUpload && Boolean(googleAvatarUrl) && selectedAvatarUrl === googleAvatarUrl

  return (
    <div
      className="fixed inset-0 z-[70] flex items-center justify-center bg-stone-900/45 p-3 backdrop-blur-[2px] sm:p-5"
      onClick={() => {
        if (!isSaving) onClose()
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="edit-profile-modal-title"
        onClick={(e) => e.stopPropagation()}
        className="flex max-h-[92dvh] w-full max-w-xl flex-col overflow-hidden rounded-3xl border border-[#E6DFD3] bg-[#FFFDF9] text-stone-800 shadow-2xl"
      >
        {/* Tiêu đề hộp thoại */}
        <div className="flex shrink-0 items-center justify-between gap-3 border-b border-[#E6DFD3] bg-[#FAF4E8] px-5 py-4 sm:px-6">
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-2xl bg-amber-100 text-amber-700 ring-1 ring-amber-300/70">
              <UserCheck className="h-5 w-5" />
            </div>
            <div>
              <h2
                id="edit-profile-modal-title"
                className="text-base font-black tracking-tight text-stone-800 sm:text-lg"
              >
                Chỉnh sửa hồ sơ cá nhân
              </h2>
              <p className="text-[11px] font-medium text-stone-500 sm:text-xs">
                Cập nhật ảnh đại diện tự do &amp; tên hiển thị trong game
              </p>
            </div>
          </div>

          <button
            type="button"
            disabled={isSaving}
            onClick={onClose}
            aria-label="Đóng hộp thoại"
            className="flex h-8 w-8 items-center justify-center rounded-xl border border-[#E6DFD3] bg-white text-stone-500 transition hover:border-amber-400 hover:text-stone-800 disabled:opacity-50"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Nội dung cuộn mượt trên màn hình nhỏ */}
        <form onSubmit={(e) => void handleSubmit(e)} className="flex min-h-0 flex-1 flex-col">
          <div className="flex-1 space-y-5 overflow-y-auto px-5 py-5 sm:px-6">
            {/* 1. KHU VỰC ĐỔI ẢNH ĐẠI DIỆN */}
            <div className="space-y-3.5 rounded-2xl border border-[#E6DFD3] bg-[#FAF7F2] p-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-1.5 text-xs font-extrabold tracking-wide text-stone-800 uppercase">
                  <Camera className="h-4 w-4 text-teal-600" />
                  <span>Ảnh đại diện</span>
                </div>
                <span className="rounded-full border border-teal-300 bg-teal-50 px-2.5 py-0.5 text-[10px] font-extrabold text-teal-800">
                  Đổi tự do • Không giới hạn thời gian
                </span>
              </div>

              {/* Khung xem trước + Nút Tải ảnh từ thiết bị & Khôi phục Google */}
              <div className="flex flex-col items-center gap-4 rounded-2xl border border-[#E6DFD3] bg-[#FFFDF9] p-3.5 sm:flex-row">
                <div className="relative shrink-0">
                  {previewAvatarUrl ? (
                    <img
                      src={previewAvatarUrl}
                      alt="Xem trước ảnh đại diện"
                      referrerPolicy="no-referrer"
                      className="h-20 w-20 rounded-2xl object-cover shadow-sm ring-2 ring-amber-400/60 sm:h-22 sm:w-22"
                    />
                  ) : (
                    <div className="flex h-20 w-20 items-center justify-center rounded-2xl bg-gradient-to-br from-amber-500 to-teal-600 text-2xl font-black text-white shadow-sm ring-2 ring-amber-400/60 sm:h-22 sm:w-22">
                      {initialLetter}
                    </div>
                  )}

                  {pendingUpload && (
                    <span className="absolute -right-1.5 -bottom-1.5 rounded-lg bg-teal-600 px-1.5 py-0.5 text-[9px] font-extrabold text-white shadow-xs">
                      256px WebP
                    </span>
                  )}
                </div>

                <div className="flex w-full min-w-0 flex-1 flex-col gap-2">
                  <input
                    ref={fileInputRef}
                    type="file"
                    accept="image/jpeg,image/png,image/webp,image/gif"
                    onChange={(e) => void handleChooseFile(e)}
                    className="hidden"
                  />

                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      disabled={isSaving || isProcessingFile}
                      onClick={() => fileInputRef.current?.click()}
                      className="inline-flex min-h-[36px] items-center gap-1.5 rounded-xl bg-teal-600 px-3.5 py-1.5 text-xs font-extrabold text-white shadow-2xs transition hover:bg-teal-700 active:scale-98 disabled:opacity-50"
                    >
                      {isProcessingFile ? (
                        <Loader2 className="h-3.5 w-3.5 animate-spin" />
                      ) : (
                        <Upload className="h-3.5 w-3.5" />
                      )}
                      <span>Tải ảnh từ thiết bị</span>
                    </button>

                    {googleAvatarUrl && (
                      <button
                        type="button"
                        disabled={isSaving || isRestoredToGoogle}
                        onClick={handleRestoreGoogleAvatar}
                        className="inline-flex min-h-[36px] items-center gap-1.5 rounded-xl border border-[#DFD6C7] bg-[#F5EFE6] px-3 py-1.5 text-xs font-bold text-stone-700 transition hover:border-amber-400 hover:bg-amber-50 hover:text-amber-800 disabled:cursor-not-allowed disabled:opacity-50"
                      >
                        <RotateCcw className="h-3.5 w-3.5 text-amber-600" />
                        <span>
                          {isRestoredToGoogle
                            ? 'Đang dùng ảnh Google gốc'
                            : 'Khôi phục ảnh Google gốc'}
                        </span>
                      </button>
                    )}
                  </div>

                  <p className="text-[11px] leading-relaxed text-stone-500">
                    Hỗ trợ <strong className="text-stone-700">JPG, PNG, WEBP, GIF</strong> (tối đa{' '}
                    <strong className="text-stone-700">2MB</strong>). Ảnh tải lên sẽ tự động căn
                    vuông &amp; nén nhẹ <strong className="text-stone-700">256×256 WebP</strong> để
                    hiển thị sắc nét, siêu mượt.
                  </p>
                </div>
              </div>

              {/* Bộ sưu tập 10 Avatar Game có sẵn */}
              <div className="space-y-2">
                <div className="flex items-center justify-between text-[11px] font-bold text-stone-600">
                  <span className="inline-flex items-center gap-1">
                    <ImagePlus className="h-3.5 w-3.5 text-amber-600" />
                    Bộ sưu tập Avatar Game có sẵn (chọn 1 chạm):
                  </span>
                  <span className="text-[10px] text-stone-400">
                    {PRESET_GAME_AVATARS.length} mẫu
                  </span>
                </div>

                <div className="grid grid-cols-5 gap-2">
                  {PRESET_GAME_AVATARS.map((item) => {
                    const isSelected = !pendingUpload && selectedAvatarUrl === item.url
                    return (
                      <button
                        key={item.id}
                        type="button"
                        disabled={isSaving}
                        onClick={() => handlePickPresetAvatar(item.url)}
                        title={`${item.label} — ${item.subtitle}`}
                        className={`group relative flex flex-col items-center gap-1 rounded-2xl border p-1.5 text-center transition active:scale-95 ${
                          isSelected
                            ? 'border-amber-500 bg-amber-50/90 shadow-2xs ring-2 ring-amber-400/50'
                            : 'border-[#E6DFD3] bg-[#FFFDF9] hover:border-amber-300 hover:bg-white'
                        }`}
                      >
                        <img
                          src={item.url}
                          alt={item.label}
                          className="h-11 w-11 rounded-xl object-cover transition group-hover:scale-105 sm:h-12 sm:w-12"
                        />
                        <span className="w-full truncate text-[10px] font-bold text-stone-700">
                          {item.label}
                        </span>
                        {isSelected && (
                          <span className="absolute top-1 right-1 flex h-4 w-4 items-center justify-center rounded-full bg-amber-600 text-white shadow-2xs">
                            <Check className="h-2.5 w-2.5 stroke-[3]" />
                          </span>
                        )}
                      </button>
                    )
                  })}
                </div>
              </div>
            </div>

            {/* 2. KHU VỰC ĐỔI TÊN HIỂN THỊ TRONG GAME (KHÓA 3 NGÀY) */}
            <div className="space-y-3 rounded-2xl border border-[#E6DFD3] bg-[#FAF7F2] p-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <label
                  htmlFor="player-display-name-input"
                  className="flex items-center gap-1.5 text-xs font-extrabold tracking-wide text-stone-800 uppercase"
                >
                  <Sparkles className="h-4 w-4 text-amber-600" />
                  <span>Tên hiển thị trong game</span>
                </label>

                <span
                  className={`font-mono text-[11px] font-bold ${
                    cleanedName.length < MIN_DISPLAY_NAME_LENGTH ||
                    cleanedName.length > MAX_DISPLAY_NAME_LENGTH
                      ? 'text-rose-600'
                      : 'text-stone-500'
                  }`}
                >
                  {cleanedName.length}/{MAX_DISPLAY_NAME_LENGTH} ký tự
                </span>
              </div>

              <div className="relative">
                <input
                  id="player-display-name-input"
                  type="text"
                  value={cooldown.canChangeName ? nameInput : profile.displayName}
                  disabled={!cooldown.canChangeName || isSaving}
                  maxLength={32}
                  onChange={(e) => {
                    setErrorMsg(null)
                    setNameInput(e.target.value)
                  }}
                  onBlur={() => {
                    if (cooldown.canChangeName) {
                      setNameInput((prev) => sanitizeDisplayName(prev))
                    }
                  }}
                  placeholder="Nhập tên hiển thị từ 2 đến 24 ký tự..."
                  className={`min-h-[44px] w-full rounded-xl border px-3.5 py-2.5 text-sm font-bold transition focus:outline-none ${
                    cooldown.canChangeName
                      ? 'border-[#DFD6C7] bg-[#FFFDF9] text-stone-800 placeholder:font-normal placeholder:text-stone-400 focus:border-amber-500 focus:ring-2 focus:ring-amber-500/20'
                      : 'cursor-not-allowed border-[#E6DFD3] bg-[#EFE9DD] pr-10 text-stone-500'
                  }`}
                />
                {!cooldown.canChangeName && (
                  <Lock className="pointer-events-none absolute top-1/2 right-3.5 h-4 w-4 -translate-y-1/2 text-stone-400" />
                )}
              </div>

              {isNameModified && nameValidationErr && (
                <p className="text-xs font-semibold text-rose-600">{nameValidationErr}</p>
              )}

              {/* Thông báo trạng thái chờ 3 ngày */}
              {cooldown.canChangeName ? (
                <div className="flex items-start gap-2 rounded-xl border border-amber-300/90 bg-amber-50/85 px-3 py-2.5 text-xs leading-relaxed text-amber-900">
                  <Clock className="mt-0.5 h-4 w-4 shrink-0 text-amber-600" />
                  <span>
                    Sau khi đổi tên, bạn sẽ cần đợi <strong>3 ngày</strong> cho lần đổi tiếp theo.
                  </span>
                </div>
              ) : (
                <div className="flex items-start gap-2.5 rounded-xl border border-[#DFD6C7] bg-[#FFFDF9] px-3.5 py-2.5 text-xs leading-relaxed text-stone-700">
                  <Lock className="mt-0.5 h-4 w-4 shrink-0 text-amber-600" />
                  <div className="space-y-0.5">
                    <div className="font-bold text-stone-800">
                      Bạn có thể đổi tên lại sau{' '}
                      <span className="text-amber-700">{cooldown.formattedRemaining}</span>
                    </div>
                    <div className="text-[11px] text-stone-500">
                      {cooldown.formattedUnlockDate
                        ? `Mở khóa lúc ${cooldown.formattedUnlockDate}. `
                        : ''}
                      Bạn vẫn có thể thay đổi ảnh đại diện và bấm <strong>Lưu thay đổi</strong> bất
                      cứ lúc nào!
                    </div>
                  </div>
                </div>
              )}
            </div>

            {/* Thông báo lỗi nếu có */}
            {errorMsg && (
              <div
                role="alert"
                className="flex items-start gap-2 rounded-2xl border border-rose-300 bg-rose-50 px-3.5 py-2.5 text-xs font-semibold leading-relaxed text-rose-800 shadow-2xs"
              >
                <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-rose-600" />
                <span>{errorMsg}</span>
              </div>
            )}
          </div>

          {/* Thanh nút hành động cố định bên dưới */}
          <div className="flex shrink-0 items-center justify-end gap-2.5 border-t border-[#E6DFD3] bg-[#FAF4E8] px-5 py-3.5 sm:px-6">
            <button
              type="button"
              disabled={isSaving}
              onClick={onClose}
              className="min-h-[40px] rounded-xl border border-[#DFD6C7] bg-white px-4 py-2 text-xs font-bold text-stone-700 transition hover:bg-[#F5EFE6] disabled:opacity-50 sm:text-sm"
            >
              Hủy
            </button>

            <button
              type="submit"
              disabled={!canSubmit}
              className="inline-flex min-h-[40px] items-center justify-center gap-1.5 rounded-xl bg-amber-600 px-5 py-2 text-xs font-extrabold text-white shadow-xs transition hover:bg-amber-700 active:scale-98 disabled:cursor-not-allowed disabled:opacity-45 sm:text-sm"
            >
              {isSaving ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" />
                  <span>Đang lưu...</span>
                </>
              ) : (
                <>
                  <Check className="h-4 w-4" />
                  <span>Lưu thay đổi</span>
                </>
              )}
            </button>
          </div>
        </form>
      </div>
    </div>
  )
}
