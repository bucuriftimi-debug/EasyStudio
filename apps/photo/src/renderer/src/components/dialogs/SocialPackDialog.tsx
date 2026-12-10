import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { FolderOpen, Share2 } from 'lucide-react'
import { Button, Modal, Segmented, Switch } from '@easystudio/ui'
import { isElectron, pickFolder } from '../../platform'
import { exportSocialPack, SOCIAL_FORMATS, type SocialFit, type SocialFormatId } from '../../state/socialPack'

export function SocialPackDialog({ onClose }: { onClose: () => void }) {
  const { t } = useTranslation()
  const [ids, setIds] = useState<SocialFormatId[]>(['post', 'story', 'thumb'])
  const [fit, setFit] = useState<SocialFit>('blur')
  const [format, setFormat] = useState<'jpeg' | 'png'>('jpeg')
  const [folder, setFolder] = useState<string | null>(null)
  const toggle = (id: SocialFormatId, on: boolean) => setIds((cur) => (on ? [...cur, id] : cur.filter((x) => x !== id)))
  const run = async () => {
    if (!folder) return
    if (await exportSocialPack(ids, fit, format, folder)) onClose()
  }
  return (
    <Modal
      title={t('social.title')}
      onClose={onClose}
      width={480}
      footer={
        <>
          <Button onClick={onClose}>{t('dialog.cancel')}</Button>
          <Button variant="primary" onClick={() => void run()} disabled={!ids.length || !folder}>
            <Share2 size={15} /> {t('social.export', { count: ids.length })}
          </Button>
        </>
      }
    >
      <div className="export-form">
        <p className="field-hint">{t('social.intro')}</p>
        {!isElectron && <p className="exp-warn">{t('batch.desktopOnly')}</p>}
        {SOCIAL_FORMATS.map((f) => (
          <Switch key={f.id} checked={ids.includes(f.id)} onChange={(on) => toggle(f.id, on)} label={`${t(`social.${f.id}`)} · ${f.w} × ${f.h}`} />
        ))}
        <div className="es-field">
          <span>{t('social.fit')}</span>
          <Segmented<SocialFit>
            value={fit}
            onChange={setFit}
            options={[
              { value: 'blur', label: t('social.fitBlur') },
              { value: 'fill', label: t('social.fitFill') }
            ]}
          />
        </div>
        <div className="es-field">
          <span>{t('export.format')}</span>
          <Segmented<'jpeg' | 'png'>
            value={format}
            onChange={setFormat}
            options={[
              { value: 'jpeg', label: 'JPG' },
              { value: 'png', label: 'PNG' }
            ]}
          />
        </div>
        <div className="batch-row">
          <Button onClick={async () => setFolder(await pickFolder())} disabled={!isElectron}>
            <FolderOpen size={15} /> {t('batch.folder')}
          </Button>
          <span className="field-hint batch-folder">{folder ?? t('batch.noFolder')}</span>
        </div>
      </div>
    </Modal>
  )
}
