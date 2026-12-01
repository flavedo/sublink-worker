/** @jsxRuntime automatic */
/** @jsxImportSource hono/jsx */

export const Navbar = ({ t }) => (
  <header class="app-header">
    <div class="shell header-bar">
      <button class="wordmark" type="button" x-on:click="navigate('convert')" aria-label="Sublink">
        <span class="brand-icon"><i class="fa-solid fa-link" aria-hidden="true"></i></span>
        <span>Sublink</span>
      </button>
      <nav class="header-actions" aria-label="快捷入口">
        <button class="action quiet" type="button" x-on:click="navigate('saved')"
          x-bind:aria-current="screen === 'saved' ? 'page' : null">
          <i class="fa-regular fa-bookmark" aria-hidden="true"></i>{t('localSubscriptions')}
        </button>
        <button class="action square" type="button" x-on:click="toggleDarkMode()" aria-label={t('themeToggle')}
          x-bind:aria-pressed="darkMode ? 'true' : 'false'">
          <i class="fa-regular" x-bind:class="darkMode ? 'fa-sun' : 'fa-moon'" aria-hidden="true"></i>
        </button>
      </nav>
    </div>
  </header>
);
