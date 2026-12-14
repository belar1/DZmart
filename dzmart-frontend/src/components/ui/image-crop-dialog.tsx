import { useState, useCallback } from 'react'
import { useTranslation } from 'react-i18next'
import Cropper, { type Area } from 'react-easy-crop'
import { Dialog, DialogContent, DialogHeader, DialogTitle } from './dialog'
import { Button } from './button'
import { Check, Loader2, X } from 'lucide-react'

const loadImage = (url: string): Promise<HTMLImageElement> =>
  new Promise((resolve, reject) => {
    const image = new Image()
    image.addEventListener('load', () => resolve(image))
    image.addEventListener('error', () => reject(new Error('crop-load')))
    image.src = url
  })

/** قص الصورة من الإحداثيات المحددة — الدائرة تُصدر PNG شفافاً خارج الدائرة */
async function cropToBlob(imageSrc: string, crop: Area, shape: 'circle' | 'rect'): Promise<Blob> {
  const image = await loadImage(imageSrc)
  const canvas = document.createElement('canvas')
  canvas.width = crop.width
  canvas.height = crop.height
  const ctx = canvas.getContext('2d')!
  if (shape === 'circle') {
    ctx.beginPath()
    ctx.arc(crop.width / 2, crop.height / 2, crop.width / 2, 0, 2 * Math.PI)
    ctx.closePath()
    ctx.clip()
  }
  ctx.drawImage(image, crop.x, crop.y, crop.width, crop.height, 0, 0, crop.width, crop.height)
  return new Promise((resolve, reject) => {
    canvas.toBlob(
      blob => (blob ? resolve(blob) : reject(new Error('crop-create'))),
      shape === 'circle' ? 'image/png' : 'image/jpeg',
      0.92,
    )
  })
}

export interface PendingCrop {
  kind: 'logo' | 'cover_image'
  src: string
  aspect: number
  shape: 'circle' | 'rect'
  title: string
}

interface ImageCropDialogProps {
  pending: PendingCrop | null
  onConfirm: (kind: 'logo' | 'cover_image', blob: Blob) => void
  onCancel: () => void
}

/** نافذة قص الصورة بنمط فيسبوك — اسحب و كبّر لتحديد الجزء الظاهر ثم أكّد */
export function ImageCropDialog({
  pending, onConfirm, onCancel }: ImageCropDialogProps) {
  const { t } = useTranslation()
  const [crop, setCrop] = useState({ x: 0, y: 0 })
  const [zoom, setZoom] = useState(1)
  const [area, setArea] = useState<Area | null>(null)
  const [busy, setBusy] = useState(false)

  const onCropComplete = useCallback((_visible: Area, pixels: Area) => setArea(pixels), [])

  const confirm = async () => {
    if (!pending || !area) return
    setBusy(true)
    try {
      const blob = await cropToBlob(pending.src, area, pending.shape)
      onConfirm(pending.kind, blob)
    } finally {
      setBusy(false)
    }
  }

  const close = () => {
    if (pending) URL.revokeObjectURL(pending.src)
    onCancel()
  }

  return (
    <Dialog open={!!pending} onOpenChange={o => { if (!o) close() }}>
      <DialogContent className="max-w-md gap-4">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2 text-lg">
            {pending?.title}
          </DialogTitle>
        </DialogHeader>

        <div className="relative w-full bg-slate-900 rounded-xl overflow-hidden select-none" style={{ height: 300 }}>
          {pending && (
            <Cropper
              image={pending.src}
              crop={crop}
              zoom={zoom}
              aspect={pending.aspect}
              onCropChange={setCrop}
              onZoomChange={setZoom}
              onCropComplete={onCropComplete}
              showGrid={false}
              style={{ cropAreaStyle: { borderRadius: pending.shape === 'circle' ? '50%' : '12px' } }}
            />
          )}
        </div>

        <div className="flex items-center gap-3">
          <span className="text-xs text-muted-foreground shrink-0">{t('components.zoom')}</span>
          <input
            type="range" min={1} max={3} step={0.01} value={zoom}
            onChange={e => setZoom(Number(e.target.value))}
            className="w-full accent-[#FF5E00] cursor-pointer" dir="ltr"
          />
        </div>
        <p className="text-xs text-muted-foreground -mt-2">
          {t('components.cropHint')}
        </p>

        <div className="flex gap-2 justify-end">
          <Button variant="outline" onClick={close} className="gap-1.5">
            <X size={14} /> {t('components.cancel')}
          </Button>
          <Button onClick={confirm} disabled={busy || !area} className="gap-1.5">
            {busy ? <Loader2 size={14} className="animate-spin" /> : <Check size={14} />}
            {busy ? t('components.cropping') : t('components.confirmUpload')}
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  )
}
