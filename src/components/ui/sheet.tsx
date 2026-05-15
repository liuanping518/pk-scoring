import { cn } from '@/lib/utils'
import { X } from 'lucide-react'
import { type MouseEvent } from 'react'

interface SheetProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  side?: 'left' | 'right'
  children: React.ReactNode
}

export function Sheet({ open, onOpenChange, side = 'right', children }: SheetProps) {
  if (!open) return null
  return (
    <div className="fixed inset-0 z-50">
      <div className="fixed inset-0 bg-black/50 animate-fade-in" onClick={() => onOpenChange(false)} />
      <div
        className={cn(
          'fixed top-0 bottom-0 z-50 bg-white shadow-xl animate-slide-up',
          side === 'right' ? 'right-0 w-full max-w-sm' : 'left-0 w-full max-w-sm'
        )}
      >
        <div className="flex items-center justify-between p-4 border-b">
          <span />
          <button onClick={() => onOpenChange(false)} className="p-1 rounded-md hover:bg-gray-100">
            <X size={20} />
          </button>
        </div>
        <div className="p-4">{children}</div>
      </div>
    </div>
  )
}
