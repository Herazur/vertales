import assert from 'node:assert/strict';
import { test } from 'node:test';
import { fresh, stamp, transferTime } from '../src/activity.ts';
import { translate, transferMessage } from '../src/language.ts';
import { listing, listingAvailable } from '../src/storeLinks.ts';
import config from '../app.config.js';
import manifest from '../app.json' with { type: 'json' };
import eas from '../eas.json' with { type: 'json' };

test('Misafir süresi aynı güne eklenir, eski ve sınırı aşan süre misafirde korunur', () => {
  const now = Date.UTC(2026, 6, 30, 10);
  const today = stamp(now), old = stamp(now - 30 * 86400000);
  const account = { ...fresh, week: 120, days: { [today]: { seconds: 86370, chapters: [1] } } };
  const guest = { ...fresh, days: {
    [today]: { seconds: 90, chapters: [2] }, [old]: { seconds: 100, chapters: [3] },
  } };
  const r = transferTime(guest, account, { [today]: 86370 }, now);
  assert.deepEqual(r.journal.days[today], { seconds: 86400, chapters: [1, 2] });
  assert.equal(r.journal.week, 120);
  assert.equal(r.seconds, 30);
  assert.equal(r.minutes[today], 86400);
  assert.equal(r.remaining.days[today].seconds, 60);
  assert.equal(r.remaining.days[old].seconds, 100);
  assert.equal(guest.days[today].seconds, 90);
});

test('Misafir onayı ve ücretli bölüm iletişim kutusu doğru dil ve tutarı gösterir', () => {
  assert.match(transferMessage('tr', 1, 2, 3, 180), /3 kayıtlı sahne.*\n.*3 dk/);
  assert.match(transferMessage('en', 0, 0, 1, 61), /Saved scenes: 1\n.*1 min 1 sec/);
  assert.equal(translate('5 jetonla aç', 'en'), 'Unlock for 5 coins');
  assert.equal(translate('Bakiyen 7 jeton.\n1.02.2027 tarihinde ücretsiz.', 'en'),
    'Your balance is 7 coins.\nFree on 1.02.2027.');
  assert.equal(translate('Hesabı sil', 'en'), 'Delete account');
  assert.equal(translate('Hesabı sil', 'tr'), 'Hesabı sil');
  assert.equal(translate('₺25 / ay · Abone ol', 'en'), '₺25 / month · Subscribe');
});

test('Mağaza adresleri dağıtım kimlikleriyle eşleşir, 404 ve 410 sayfalarına yönlendirme yapılmaz', async () => {
  assert.equal(listing.ios, 'https://apps.apple.com/app/id' + eas.submit.production.ios.ascAppId);
  assert.equal(new URL(listing.android).searchParams.get('id'), manifest.expo.android.package);
  for (const platform of ['ios', 'android']) {
    for (const status of [200, 404, 410, 405, 429]) {
      const seen = [];
      const ok = await listingAvailable(platform, async (url, options) => {
        seen.push([url, options.method, options.credentials]);
        return { status };
      });
      assert.deepEqual(seen, [[listing[platform], 'HEAD', 'omit']]);
      assert.equal(ok, ![404, 410].includes(status));
    }
  }
});

test('iOS seri bağlantılarını varsayılan olarak alır, eski geliştirme profili hariç tutulabilir', t => {
  const old = process.env.VERTALES_IOS_ASSOCIATED_DOMAINS;
  t.after(() => {
    if (old == null) delete process.env.VERTALES_IOS_ASSOCIATED_DOMAINS;
    else process.env.VERTALES_IOS_ASSOCIATED_DOMAINS = old;
  });
  delete process.env.VERTALES_IOS_ASSOCIATED_DOMAINS;
  const build = () => config({ config: structuredClone(manifest.expo) });
  assert.deepEqual(build().ios.associatedDomains, ['applinks:vertales.com']);
  process.env.VERTALES_IOS_ASSOCIATED_DOMAINS = '0';
  assert.equal(build().ios.associatedDomains, undefined);
});
