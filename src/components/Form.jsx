/** @jsxRuntime automatic */
/** @jsxImportSource hono/jsx */
import { PREDEFINED_RULE_SETS } from '../config/index.js';
import { SettingsButton, SettingsDialog } from './ConversionSettings.jsx';
import { Footer } from './Footer.jsx';
import { Navbar } from './Navbar.jsx';
import { formLogicFn } from './formLogic.js';
import { createLocalSubscriptionStore } from './localSubscriptions.js';

const FORM_TRANSLATIONS = [
  'convert', 'processing', 'saveConfigSuccess', 'configContentRequired', 'configSaveFailed',
  'configValidationError', 'validJsonConfig', 'validYamlConfig', 'parserUnavailable',
  'confirmClearConfig', 'confirmClearAll', 'urlParsedSuccess', 'confirmRemoveLocalSubscription',
  'invalidLocalSubscriptionKey', 'shortCodeConflict', 'localSubscriptionSaved', 'localSubscriptionListFailed',
  'loadLocalSubscriptionFailed', 'removeLocalSubscriptionFailed', 'saveLocalSubscriptionFailed',
  'localSubscriptionShortLinkPending', 'localSubscriptionShortLinkFailed',
  'localSubscriptionStatusFailed', 'copied', 'pasteFallback', 'copyFallback'
];

const LINK_FIELDS = [
  ['clash', 'Clash'],
  ['singbox', 'Sing-box'],
  ['surge', 'Surge'],
  ['xray', 'Xray']
];

const InputPanel = ({ t }) => (
  <form class="source" {...{'x-on:submit.prevent': 'submitForm()'}}>
    <div class="editor-toolbar">
      <h2><label for="input"><i class="fa-solid fa-align-left" aria-hidden="true"></i>{t('shareUrls')}</label></h2>
      <label class="short-code" for="custom-short-code">
        <span>{t('localSubscriptionKey')}</span>
        <input id="custom-short-code" type="text" name="shortCode" x-ref="shortCode" x-model="customShortCode"
          x-on:input="conversionError = ''" x-bind:readonly="savingSubscription"
          placeholder={t('localSubscriptionKeyPlaceholder')} autocapitalize="none" spellcheck="false" autocomplete="off" />
      </label>
      <div class="inline-actions editor-actions">
        <button class="action quiet" type="button" x-on:click="pasteInput()" x-bind:disabled="savingSubscription">
          <i class="fa-regular fa-clipboard" aria-hidden="true"></i>{t('paste')}
        </button>
        <button class="action primary" type="submit" x-bind:disabled="savingSubscription || savingConfig">
          <span x-text="savingSubscription ? processingText : convertText">{t('convert')}</span>
          <i class="fa-solid fa-arrow-right" aria-hidden="true"></i>
        </button>
      </div>
    </div>
    <p class="error-text conversion-error" role="alert" x-text="conversionError" x-show="conversionError" x-cloak></p>
    <textarea id="input" name="input" x-ref="inputTextarea" x-model="input" class="source-input"
      rows={30} wrap="off" spellcheck="false" aria-describedby="input-hint" autocapitalize="none"
      x-bind:readonly="savingSubscription" placeholder={t('urlPlaceholder')} required></textarea>
    <div class="input-meta">
      <p class="fine" id="input-hint">{t('sourceHint')}</p>
      <div class="inline-actions">
        <span class="fine count" x-text="sourceLineCount + ' 行'" x-cloak></span>
        <button class="action quiet" type="button" x-show="input.length" x-cloak
          x-on:click="clearAll()" x-bind:disabled="savingSubscription">{t('clearInput')}</button>
      </div>
    </div>
    <p class="fine inline-feedback editor-feedback" role="status" x-text="pasteFeedback" x-show="pasteFeedback" x-cloak></p>
  </form>
);

const ResultPanel = ({ t }) => (
  <section aria-labelledby="output-title" x-ref="subscriptionResults" tabindex="-1">
    <div class="section-heading">
      <h2 id="output-title">{t('conversionResults')}</h2>
      <span class="fine" role="status" x-text="shortLinks ? $el.dataset.ready : $el.dataset.empty"
        data-ready={t('linksReady')} data-empty={t('emptyResults')}>{t('emptyResults')}</span>
    </div>
    <ul class="format-list">
      {LINK_FIELDS.map(([format, label]) => (
        <li key={format}>
          <div class="format-name">
            <strong>{label}</strong>
            <code class="fine" x-text={`shortLinkPath('${format}')`}></code>
          </div>
          <button class="action quiet copy-action" type="button" x-on:click={`copyLink('${format}')`}
            aria-label={`复制 ${label} 短链`} x-show="shortLinks" x-cloak x-bind:disabled="savingSubscription">
            <i class="fa-regular" x-bind:class={`copiedFormat === '${format}' ? 'fa-circle-check' : 'fa-copy'`} aria-hidden="true"></i>
            <span x-text={`copiedFormat === '${format}' ? '${t('copied')}' : '${t('copyLink')}'`}>{t('copyLink')}</span>
          </button>
          <input id={`link-${format}`} class="link-field" type="text" readonly
            aria-label={`${label} 短链`} x-show={`revealedFormat === '${format}'`} x-cloak
            x-bind:value={`shortLinks?.${format} || ''`} />
        </li>
      ))}
    </ul>
    <p class="fine inline-feedback" role="status" x-text="localSubscriptionStatus"></p>
    <span class="visually-hidden" role="status" x-text="copyFeedback"></span>
  </section>
);

const SavedSubscriptions = ({ t }) => (
  <section aria-labelledby="saved-title" class="local-subscriptions">
    <div class="section-heading">
      <h2 id="saved-title"><i class="fa-regular fa-bookmark" aria-hidden="true"></i>{t('localSubscriptions')}</h2>
      <span class="fine" x-text="savedSubscriptionKeys.length + ' 条'" x-cloak></span>
    </div>
    <p class="fine inline-feedback" x-show="!savedSubscriptionKeys.length && !localSubscriptionListError" x-cloak>{t('localSubscriptionsEmpty')}</p>
    <p class="error-text inline-feedback" role="status" x-text="localSubscriptionListError"></p>
    <ul class="saved-list">
      <template x-for="key in savedSubscriptionKeys" x-bind:key="key">
        <li class="saved-item">
          <code x-text="key"></code>
          <div class="inline-actions">
            <button class="action quiet" type="button" x-on:click="if (loadLocalSubscription(key)) $refs.inputTextarea.focus()"
              x-bind:disabled="savingSubscription || savingConfig">{t('loadLocalSubscription')}</button>
            <button class="action quiet danger" type="button" x-on:click="removeLocalSubscription(key)"
              x-bind:aria-label="$el.dataset.label + ' ' + key" data-label={t('removeLocalSubscription')}
              x-bind:disabled="savingSubscription"><i class="fa-regular fa-trash-can" aria-hidden="true"></i></button>
          </div>
        </li>
      </template>
    </ul>
  </section>
);

const OverwriteDialog = ({ t }) => (
  <dialog x-ref="overwriteDialog" aria-labelledby="overwrite-title" aria-describedby="overwrite-description">
    <form method="dialog">
      <h2 id="overwrite-title">{t('overwriteSubscriptionTitle')}</h2>
      <p id="overwrite-description" class="fine inline-feedback"
        x-text="$el.dataset.message.replace('{key}', pendingOverwriteKey)"
        data-message={t('confirmOverwriteLocalSubscription')}></p>
      <div class="dialog-actions">
        <button class="action quiet" type="submit" value="cancel" autofocus>{t('cancel')}</button>
        <button class="action primary" type="submit" value="overwrite">{t('confirmOverwrite')}</button>
      </div>
    </form>
  </dialog>
);

export const Form = ({ t }) => {
  const translations = Object.fromEntries(FORM_TRANSLATIONS.map(key => [key, t(key)]));
  const scriptContent = [
    `window.APP_TRANSLATIONS = ${JSON.stringify(translations)};`,
    `window.PREDEFINED_RULE_SETS = ${JSON.stringify(PREDEFINED_RULE_SETS)};`,
    "if (typeof __name === 'undefined') { var __name = function(fn) { return fn; }; }",
    `const localSubscriptions = (${createLocalSubscriptionStore.toString()})();`,
    `(${formLogicFn.toString()})(localSubscriptions);`
  ].join('\n');

  return (
    <div class="sublink-workspace" x-data="formData()" {...{'x-on:storage.window': 'refreshLocalSubscriptions()'}}>
      <Navbar t={t} />
      <main class="shell">
        <div class="page-heading"><h1>{t('conversionTitle')}</h1></div>
        <InputPanel t={t} />
        <div class="workspace-summary">
          <ResultPanel t={t} />
          <div class="workspace-secondary">
            <SavedSubscriptions t={t} />
            <SettingsButton t={t} />
          </div>
        </div>
      </main>
      <Footer t={t} />
      <SettingsDialog t={t} />
      <OverwriteDialog t={t} />
      <script dangerouslySetInnerHTML={{ __html: scriptContent }} />
    </div>
  );
};
