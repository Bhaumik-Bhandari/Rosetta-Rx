/**
 * @file client/src/i18n/__tests__/patientLabels.test.jsx - Checks translated display labels.
 * @owner A
 * @author A (written with ChatGPT)
 * @explain This test renders the login labels and language picker in the selected language.
 * @dependsOn LoginPage.jsx, LanguagePicker.jsx and locale resources
 * @usedBy client tests
 * @contract none
 * @status real
 */
import { renderToStaticMarkup } from 'react-dom/server';
import { MemoryRouter } from 'react-router-dom';
import { describe, expect, it, vi } from 'vitest';
import i18n, { changeLanguage } from '../index.js';
import { LoginPage } from '../../auth/LoginPage.jsx';

vi.mock('../../app/SyncChip.jsx', () => ({ SyncChip: () => null }));

describe('patient display language', () => {
  it('renders the login language selector and translated labels', async () => {
    await changeLanguage('pa');
    const html = renderToStaticMarkup(<MemoryRouter><LoginPage /></MemoryRouter>);
    expect(html).toContain(i18n.t('login.email'));
    expect(html).toContain(i18n.t('login.password'));
    expect(html).toContain(i18n.t('login.signIn'));
    expect(html).toContain('ਪੰਜਾਬੀ');
    await changeLanguage('en');
  });
});
