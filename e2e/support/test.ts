import { AxeBuilder } from '@axe-core/playwright';
import { type Page, test as dasar, expect } from '@playwright/test';
import { ACCESS_TOKEN_COOKIE } from '../../src/features/auth/utils/session';
import { Api, type Pelaku } from './api';
import { APP_URL } from './env';

interface Fixtures {
  api: Api;
  /** Halaman baru (context sendiri) yang sudah masuk sebagai `pelaku`. */
  masuk: (pelaku: Pelaku) => Promise<Page>;
}

export const test = dasar.extend<Fixtures>({
  api: async ({ request }, pakai) => pakai(new Api(request)),
  masuk: async ({ browser, api, contextOptions }, pakai) => {
    const tutup: (() => Promise<void>)[] = [];
    await pakai(async (pelaku) => {
      const s = typeof pelaku === 'string' ? await api.sesiBaru(pelaku) : pelaku;
      const ctx = await browser.newContext({
        ...contextOptions,
        baseURL: APP_URL,
        storageState: {
          cookies: [
            {
              name: ACCESS_TOKEN_COOKIE,
              value: encodeURIComponent(s.access_token),
              domain: new URL(APP_URL).hostname,
              path: '/',
              expires: Math.floor(Date.now() / 1000) + 86_400,
              httpOnly: false,
              secure: false,
              sameSite: 'Lax'
            }
          ],
          origins: [
            {
              origin: APP_URL,
              localStorage: [
                { name: 'teralur_refresh', value: s.refresh_token },
                { name: 'teralur_role', value: s.role }
              ]
            }
          ]
        }
      });
      tutup.push(() => ctx.close());
      return ctx.newPage();
    });
    for (const t of tutup) await t();
  }
});

/** Pelanggaran axe WCAG 2.2 AA berdampak serius atau kritis. */
export async function pelanggaranAxe(page: Page): Promise<string[]> {
  const { violations } = await new AxeBuilder({ page })
    .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'])
    .analyze();
  return violations
    .filter((v) => v.impact === 'serious' || v.impact === 'critical')
    .map((v) => `${v.id} (${v.nodes.length}): ${v.nodes[0].target.join(' ')}`);
}

export { expect };
