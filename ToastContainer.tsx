import { Check, AlertCircle, X } from 'lucide-react';
import { useStore } from '../../context/StoreContext';

export function ToastContainer() {
  const { toasts, dismissToast } = useStore();
  if (toasts.length === 0) return null;

  return (
    <div
      className="fixed bottom-5 right-5 z-[90] flex flex-col gap-2 max-w-sm w-[calc(100vw-2.5rem)] pointer-events-none"
      aria-live="polite"
    >
      {toasts.map((t) => (
        <div
          key={t.id}
          className={`pointer-events-auto flex items-center gap-3 px-4 py-3 text-sm border animate-rise-in shadow-sm ${
            t.tone === 'error'
              ? 'bg-[#FFF8F8] border-[#E7C6C6] text-[#7A2020]'
              : 'bg-[#292D2A] border-[#292D2A] text-white'
          }`}
        >
          {t.tone === 'error' ? (
            <AlertCircle className="w-4 h-4 shrink-0" strokeWidth={1.75} />
          ) : (
            <Check className="w-4 h-4 shrink-0 text-[#9AC2B3]" strokeWidth={2} />
          )}
          <span className="flex-1 leading-snug">{t.text}</span>
          <button
            type="button"
            onClick={() => dismissToast(t.id)}
            aria-label="Dismiss message"
            className="opacity-70 hover:opacity-100 p-0.5 transition-opacity"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      ))}
    </div>
  );
}
