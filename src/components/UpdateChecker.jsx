/** @jsxRuntime automatic */
/** @jsxImportSource hono/jsx */
import { APP_VERSION, GITHUB_REPO, GITHUB_API_RELEASES, DOCS_URL } from '../constants.js';

export const UpdateChecker = () => (
  <aside class="surface update-notice" x-data={`updateChecker('${APP_VERSION}', '${GITHUB_API_RELEASES}')`} x-show="showUpdateToast" x-cloak>
    <div class="panel-heading">
      <p><strong x-text="i18n.newVersionAvailable"></strong> <span x-text="'v' + latestVersion"></span></p>
      <button class="action square" type="button" x-on:click="dismissUpdate()" aria-label="关闭">
        <i class="fa-solid fa-xmark" aria-hidden="true"></i>
      </button>
    </div>
    <div class="inline-actions">
      <a class="action outline" href={`${GITHUB_REPO}/releases/latest`} target="_blank" rel="noopener noreferrer" x-text="i18n.viewRelease"></a>
      <a class="action quiet" href={`${DOCS_URL}/guide/faq#使用-vercel-cloudflare-快速部署按钮后-如何同步上游更新`}
        target="_blank" rel="noopener noreferrer" x-text="i18n.updateGuide"></a>
      <button class="action quiet" type="button" x-on:click="dismissUpdate()" x-text="i18n.later"></button>
    </div>
  </aside>
);
