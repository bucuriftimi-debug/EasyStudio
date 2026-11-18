import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { ImagePlus, Sparkles } from 'lucide-react'
import { Button, ColorButton, Modal, Segmented, Slider, Switch } from '@easystudio/ui'
import { pickImages, type PickedFile } from '../../platform'
import { changeBackground, type BackdropKind } from '../../state/backdrop'
import { useEditor } from '../../state/store'

const KINDS: BackdropKind[] = ['none', 'color', 'gradient', 'blur', 'image']
const SWATCHES = ['#ffffff', '#f3f4f6', '#111827', '#2563eb', '#16a34a', '#f59e0b', '#ec4899', '#7b6bff']

export function BackgroundDialog({ onClose }: { onClose: () => void }) {
  const { t } = useTranslation()
  const recent = useEditor((s) => s.recentColors)
  const [kind, setKind] = useState<BackdropKind>('color')
  const [color, setColor] = useState('#ffffff')
  const [color2, setColor2] = useState('#7b6bff')
  const [blur, setBlur] = useState(40)
  const [image, setImage] = useState<PickedFile | null>(null)
  const [shadow, setShadow] = useState(false)
  const [outline, setOutline] = useState(false)
  const [outlineColor, setOutlineColor] = useState('#ffffff')
  const ready = kind !== 'image' || !!image

  const apply = () => {
    onClose()
    void changeBackground({ kind, color, color2, blur, image, shadow, outline, outlineColor })
  }

  return (
    <Modal
      title={t('bg.title')}
      onClose={onClose}
      width={500}
      footer={
        <>
          <Button onClick={onClose}>{t('dialog.cancel')}</Button>
          <Button variant="primary" onClick={apply} disabled={!ready}>
            <Sparkles size={15} /> {t('bg.apply')}
          </Button>
        </>
      }
    >
      <div className="collage-form">
        <p className="field-hint">{t('bg.intro')}</p>
        <Segmented<BackdropKind> value={kind} onChange={setKind} options={KINDS.map((k) => ({ value: k, label: t(`bg.${k}`) }))} />
        {(kind === 'color' || kind === 'gradient') && (
          <div className="bg-colors">
            <ColorButton value={color} recent={recent} tip={t('bg.color')} onChange={(hex) => setColor(hex)} />
            {kind === 'gradient' && <ColorButton value={color2} recent={recent} tip={t('bg.color')} onChange={(hex) => setColor2(hex)} />}
            {kind === 'color' && SWATCHES.map((c) => <button key={c} type="button" className={`bg-swatch${c === color ? ' on' : ''}`} style={{ background: c }} aria-label={c} onClick={() => setColor(c)} />)}
          </div>
        )}
        {kind === 'blur' && <Slider label={t('bg.blurAmount')} min={1} max={100} defaultValue={40} value={blur} unit="%" onChange={setBlur} />}
        {kind === 'image' && (
          <div className="batch-row">
            <Button onClick={async () => setImage((await pickImages())[0] ?? null)}>
              <ImagePlus size={15} /> {t('bg.chooseImage')}
            </Button>
            <span className="field-hint batch-folder">{image?.name ?? t('bg.noImage')}</span>
          </div>
        )}
        <Switch checked={shadow} onChange={setShadow} label={t('bg.addShadow')} />
        <div className="collage-bg">
          <Switch checked={outline} onChange={setOutline} label={t('bg.addOutline')} />
          {outline && <ColorButton value={outlineColor} recent={recent} tip={t('bg.outline')} onChange={(hex) => setOutlineColor(hex)} />}
        </div>
      </div>
    </Modal>
  )
}
