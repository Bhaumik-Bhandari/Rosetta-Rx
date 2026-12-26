/**
 * @file client/src/app/DemoBanner.jsx - Displays the demo limitation.
 * @owner A
 * @author A (written with ChatGPT)
 * @explain The banner stays visible on every page. Its wording follows the selected interface language.
 * @dependsOn react-i18next
 * @usedBy Layout.jsx and LoginPage.jsx
 * @contract none
 * @status real
 */
import { useTranslation } from 'react-i18next';

export function DemoBanner() {
  const { t } = useTranslation();
  return <div className="demo-banner" role="note">{t('common.banner')}</div>;
}