import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Sparkles } from 'lucide-react'
import { Button, Modal, Slider, Switch } from '@easystudio/ui'
import { refineEdges } from '../../state/refine'

export function RefineDialog({ onClose }: { onClose: () => void }) {
  const { t } = useTranslation()
  const [smart, setSmart] = useState(true)
  const [shift, setShift] = useState(0)
  const [soft, setSoft] = useState(10)
  const apply = () => {
    onClose()
    void refineEdges({ smart, shift, soft })
  }
  return (
    <Modal
      title={t('refine.title')}
      onClose={onClose}
      width={440}
      footer={
        <>
          <Button onClick={onClose}>{t('dialog.cancel')}</Button>
          <Button variant="primary" onClick={apply}>
            <Sparkles size={15} /> {t('refine.apply')}
          </Button>
        </>
      }
    >
      <div className="export-form">
        <p className="field-hint">{t('refine.intro')}</p>
        <Switch checked={smart} onChange={setSmart} label={t('refine.smart')} />
        <Slider label={t('refine.shift')} min={-100} max={100} defaultValue={0} value={shift} onChange={setShift} />
        <Slider label={t('refine.soft')} min={0} max={100} defaultValue={10} value={soft} unit="%" onChange={setSoft} />
        <p className="field-hint">{t('refine.undoHint')}</p>
      </div>
    </Modal>
  )
}
