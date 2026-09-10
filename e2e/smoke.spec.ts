import { expect, test } from '@playwright/test';

/**
 * Smoke 測試：17 款 game 個別跑「能載入、有 region、無 console error」三件事。
 * 每款 game 走自己 hash route：/#<id>。
 *
 * 為什麼用 for-of 動態產生：每款 game 是獨立 test，失敗時報告會明確指出
 * 哪款掛掉，而不是一個 mega-test 塞 17 個 expect。
 */
const GAMES = [
  'lucky-wheel',
  'nine-grid',
  'scratch-card',
  'smash-egg',
  'slot-machine',
  'lotto-roll',
  'gift-box',
  'gift-rain',
  'flip-match',
  'quiz',
  'shake',
  'shake-dice',
  'ring-toss',
  'guess-gift',
  'doll-machine',
  'marquee',
  'daily-checkin',
] as const;

test('smash-egg hammer stays on the selected egg in scaled and padded embeds', async ({ page }) => {
  await page.clock.install();
  await page.clock.pauseAt(new Date());
  for (const width of [320, 390, 768]) {
    await page.setViewportSize({ width, height: 844 });
    for (const index of [0, 1, 2]) {
      await page.goto(`/?hammer-case=${width}-${index}#smash-egg`);
      const game = page.locator('.pk-egg').first();
      await expect(game).toBeVisible();
      // Reproduce host layout overrides without changing the component's artwork.
      await game.locator('.pk-egg__stage').evaluateAll((stages) => {
        for (const stage of stages) (stage as HTMLElement).style.paddingTop = '76px';
      });
      const selected = game.locator('.pk-egg__stage').nth(index);
      await selected.click();
      const geometry = await selected.evaluate((stage) => {
        const egg = stage.querySelector<HTMLElement>('.pk-egg__egg');
        const hammer = stage.querySelector<HTMLElement>('.pk-egg__hammer--swing');
        if (!egg || !hammer) throw new Error('Missing selected egg or hammer');
        for (const animation of hammer.getAnimations()) animation.finish();
        const head = hammer.querySelector('path')?.getBoundingClientRect();
        const shell = egg.querySelector('ellipse')?.getBoundingClientRect();
        if (!head || !shell) throw new Error('Missing hammer head or egg shell');
        return {
          anchoredToEgg: hammer.offsetParent === egg,
          overlapX: Math.min(head.right, shell.right) - Math.max(head.left, shell.left),
          overlapY: Math.min(head.bottom, shell.bottom) - Math.max(head.top, shell.top),
          headCenterY: (head.top + head.bottom) / 2,
          eggMiddleY: (shell.top + shell.bottom) / 2,
        };
      });
      expect(geometry.anchoredToEgg).toBe(true);
      expect(geometry.overlapX).toBeGreaterThan(0);
      expect(geometry.overlapY).toBeGreaterThan(0);
      expect(geometry.headCenterY).toBeLessThan(geometry.eggMiddleY);
    }
  }
});

test.describe('smoke: 17 款 game 個別載入', () => {
  for (const id of GAMES) {
    test(`${id} 路由載入後 .pk-game 可見、無 console error`, async ({ page }) => {
      const errors: string[] = [];
      page.on('console', (msg) => {
        if (msg.type() === 'error') errors.push(msg.text());
      });
      page.on('pageerror', (err) => {
        errors.push(`pageerror: ${err.message}`);
      });

      await page.goto(`/#${id}`, { waitUntil: 'networkidle' });

      // 預覽 tab 預設是 demo（採納 reviewer 反饋）
      const previewTab = page.getByRole('button', { name: /^預覽$|^Preview$/ });
      await expect(previewTab).toHaveAttribute('aria-pressed', 'true');

      // game 元件本體可見
      const gameRegion = page.locator('.pk-game').first();
      await expect(gameRegion).toBeVisible();

      // 沒 console error / page error
      expect(errors, `console errors: \n${errors.join('\n')}`).toHaveLength(0);
    });
  }
});

test.describe('smoke: 首頁與導航', () => {
  test('首頁載入 + 17 款 game card 全部可見', async ({ page }) => {
    await page.goto('/', { waitUntil: 'networkidle' });

    // hero
    await expect(page.locator('.docs-hero, .docs-home').first()).toBeVisible();

    // 只計遊戲導航；外部資源也共用 docs-navitem class，但不屬於 game registry。
    const navItems = page.locator('.docs-navitem:not(.docs-navitem--external)');
    await expect(navItems).toHaveCount(GAMES.length);
  });

  test('側邊欄點擊切到不同 game，URL hash 跟著變', async ({ page }) => {
    await page.goto('/', { waitUntil: 'networkidle' });

    // 桌機可見 sidebar；mobile 要先開 drawer
    const w = page.viewportSize()?.width ?? 0;
    const isMobile = w > 0 && w < 900;
    if (isMobile) {
      await page.getByRole('button', { name: /開啟選單|Open menu/ }).click();
    }

    await page.locator('.docs-navitem').first().click();
    await expect(page).toHaveURL(/#[\w-]+$/);
    await expect(page.locator('.pk-game').first()).toBeVisible();
  });
});
