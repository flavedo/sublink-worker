/** @jsxRuntime automatic */
/** @jsxImportSource hono/jsx */
import { APP_NAME, GITHUB_REPO, DOCS_URL, APP_VERSION } from '../constants.js';
import { BUILD_TIME } from '../buildInfo.js';

export const Footer = ({ t }) => {
  const buildTime = BUILD_TIME && new Intl.DateTimeFormat('zh-CN', {
    timeZone: 'Asia/Shanghai', year: 'numeric', month: '2-digit', day: '2-digit',
    hour: '2-digit', minute: '2-digit', second: '2-digit', hourCycle: 'h23'
  }).format(new Date(BUILD_TIME));

  return (
    <footer class="app-footer">
      <div class="shell footer-bar">
        <div class="footer-details">
          <span>{APP_NAME} · <a href={`${GITHUB_REPO}/releases/tag/v${APP_VERSION}`} target="_blank" rel="noopener noreferrer">v{APP_VERSION}</a></span>
          {buildTime && <time datetime={BUILD_TIME}>构建于 {buildTime} (UTC+8)</time>}
        </div>
        <nav class="footer-links" aria-label="项目资源">
          <a href={DOCS_URL} target="_blank" rel="noopener noreferrer">{t('documentation')}<i class="fa-solid fa-arrow-up-right-from-square" aria-hidden="true"></i></a>
          <a href={GITHUB_REPO} target="_blank" rel="noopener noreferrer" aria-label="GitHub"><i class="fa-brands fa-github" aria-hidden="true"></i></a>
        </nav>
      </div>
    </footer>
  );
};
