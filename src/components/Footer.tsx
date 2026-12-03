import { Check, Copy, Gamepad2, Mail, User } from 'lucide-react'
import { useState } from 'react'
import { Link } from 'react-router-dom'

const CONTACT_EMAIL = 'namnguyen2008cntt@gmail.com'

export function Footer() {
  const [copied, setCopied] = useState(false)

  const handleCopyEmail = () => {
    void navigator.clipboard.writeText(CONTACT_EMAIL).then(() => {
      setCopied(true)
      window.setTimeout(() => setCopied(false), 2000)
    })
  }

  return (
    <footer className="mt-auto w-full shrink-0 border-t border-[#E6DFD3] bg-[#F4EFE6] text-stone-700">
      <div className="mx-auto flex max-w-[1440px] flex-col gap-3.5 px-4 py-4 sm:px-6 lg:py-5">
        {/* Hàng trên: Thương hiệu + Nhãn VibeCode & Thông tin Chủ sở hữu + Liên hệ */}
        <div className="flex flex-col items-start justify-between gap-3.5 lg:flex-row lg:items-center">
          {/* Thương hiệu & Nhãn VibeCode */}
          <div className="flex flex-wrap items-center gap-2.5">
            <Link
              to="/"
              className="inline-flex items-center gap-2 text-sm font-black tracking-tight text-stone-800 transition hover:text-amber-700 sm:text-base"
            >
              <span className="flex h-7 w-7 items-center justify-center rounded-xl bg-gradient-to-br from-amber-500 to-teal-600 text-white shadow-2xs">
                <Gamepad2 className="h-4 w-4" />
              </span>
              <span>GamehubChildren</span>
            </Link>

            <span className="inline-flex items-center rounded-full border border-amber-300/90 bg-[#FFFDF9] px-3 py-1 text-[11px] font-bold text-amber-800 shadow-2xs sm:text-xs">
              ✨ App VibeCode — Phát triển theo phong cách Vibe Coding cùng AI
            </span>
          </div>

          {/* Chủ sở hữu & Email liên lạc + Nút Copy nhanh */}
          <div className="flex flex-col items-start gap-2 text-xs text-stone-700 sm:flex-row sm:flex-wrap sm:items-center sm:gap-4">
            <div className="inline-flex items-center gap-1.5 font-semibold">
              <User className="h-3.5 w-3.5 shrink-0 text-amber-600" />
              <span>
                Chủ sở hữu: <strong className="font-extrabold text-stone-800">Nguyễn Nhựt Nam</strong>
              </span>
            </div>

            <span className="hidden text-[#D5CBB8] sm:inline">•</span>

            <div className="flex flex-wrap items-center gap-1.5">
              <a
                href={`mailto:${CONTACT_EMAIL}`}
                className="inline-flex items-center gap-1.5 font-semibold text-stone-700 transition hover:text-teal-700 hover:underline"
                title="Mở ứng dụng gửi email"
              >
                <Mail className="h-3.5 w-3.5 shrink-0 text-teal-600" />
                <span>
                  Liên hệ: <strong className="font-bold text-stone-800">{CONTACT_EMAIL}</strong>
                </span>
              </a>

              <button
                type="button"
                onClick={handleCopyEmail}
                title="Sao chép nhanh địa chỉ email"
                className="inline-flex items-center gap-1 rounded-lg border border-[#DFD6C7] bg-[#FFFDF9] px-2 py-0.5 text-[11px] font-bold text-stone-600 shadow-2xs transition hover:border-amber-400 hover:text-amber-700 active:scale-95"
              >
                {copied ? (
                  <>
                    <Check className="h-3 w-3 text-teal-600" />
                    <span className="text-teal-700">Đã chép</span>
                  </>
                ) : (
                  <>
                    <Copy className="h-3 w-3 text-amber-600" />
                    <span>Copy</span>
                  </>
                )}
              </button>
            </div>
          </div>
        </div>

        {/* Hàng dưới: Dòng bản quyền nhỏ gọn */}
        <div className="flex flex-col items-start justify-between gap-1.5 border-t border-[#E6DFD3]/80 pt-2.5 text-[11px] text-stone-500 sm:flex-row sm:items-center">
          <p>© 2026 GamehubChildren. All rights reserved.</p>
          <p className="text-[11px] text-stone-500">
            Sân chơi trí tuệ Rubik 3D, Sudoku Trí Tuệ &amp; Cờ Caro Đấu Trí thân thiện cho mọi lứa tuổi.
          </p>
        </div>
      </div>
    </footer>
  )
}
