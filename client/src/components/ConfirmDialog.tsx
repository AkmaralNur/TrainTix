import { useEffect, type ReactNode } from 'react'

type Props = {
  title: string
  children?: ReactNode
  confirmText: string
  danger?: boolean
  confirmDisabled?: boolean
  onConfirm: () => void
  onCancel: () => void
}

// Окно «Вы уверены?» поверх страницы
function ConfirmDialog({ title, children, confirmText, danger, confirmDisabled, onConfirm, onCancel }: Props) {
  // Закрыть по клавише Esc
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onCancel()
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [onCancel])

  return (
    <div className="dialog-backdrop" onClick={onCancel}>
      <div
        className="card dialog"
        role="dialog"
        aria-modal="true"
        aria-labelledby="dialog-title"
        onClick={(e) => e.stopPropagation()} // клик внутри окна не закрывает его
      >
        <h2 id="dialog-title" className="dialog__title">
          {title}
        </h2>
        {children}
        <div className="dialog__actions">
          <button type="button" className="btn btn--outline" onClick={onCancel}>
            Назад
          </button>
          <button
            type="button"
            className={`btn ${danger ? 'btn--danger' : 'btn--primary'}`}
            onClick={onConfirm}
            disabled={confirmDisabled}
          >
            {confirmText}
          </button>
        </div>
      </div>
    </div>
  )
}

export default ConfirmDialog
