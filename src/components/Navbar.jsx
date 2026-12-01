/** @jsxRuntime automatic */
/** @jsxImportSource hono/jsx */

export const Navbar = ({ t }) => (
  <header class="app-header">
    <div class="shell header-bar">
      <span class="wordmark">
        <span class="brand-icon"><i class="fa-solid fa-link" aria-hidden="true"></i></span>
        <span>Sublink</span>
      </span>
      <button class="action square" type="button" x-on:click="toggleDarkMode()" aria-label={t('themeToggle')}
        x-bind:aria-pressed="darkMode ? 'true' : 'false'">
        <i class="fa-regular" x-bind:class="darkMode ? 'fa-sun' : 'fa-moon'" aria-hidden="true"></i>
      </button>
    </div>
  </header>
);
