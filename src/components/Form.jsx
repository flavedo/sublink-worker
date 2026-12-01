/** @jsxRuntime automatic */
/** @jsxImportSource hono/jsx */
import { PREDEFINED_RULE_SETS } from '../config/index.js';
import { ConversionSettings } from './ConversionSettings.jsx';
import { Footer } from './Footer.jsx';
import { Navbar } from './Navbar.jsx';
import { formLogicFn } from './formLogic.js';
import { createLocalSubscriptionStore } from './localSubscriptions.js';

const FORM_TRANSLATIONS = [
  'convert', 'processing', 'saveConfigSuccess', 'configContentRequired', 'configSaveFailed',
  'configValidationError', 'validJsonConfig', 'validYamlConfig', 'parserUnavailable',
  'confirmClearConfig', 'confirmClearAll', 'errorGeneratingLinks', 'urlParsedSuccess',
  'confirmRemoveLocalSubscription', 'confirmOverwriteLocalSubscription', 'invalidLocalSubscriptionKey',
  'staleLocalSubscriptionInput', 'localSubscriptionSaved', 'localSubscriptionListFailed',
  'loadLocalSubscriptionFailed', 'removeLocalSubscriptionFailed', 'saveLocalSubscriptionFailed',
  'localSubscriptionShortLinkPending', 'localSubscriptionShortLinkFailed',
  'localSubscriptionStatusFailed', 'copied', 'pasteFallback', 'copyFallback',
  'compactNodeNames', 'filterNoticeNodes', 'settingsSummary', 'settingsEnabled'
];

const LINK_FIELDS = [
  ['clash', 'Clash', 'YAML 配置'],
  ['singbox', 'Sing-box', 'JSON 配置'],
  ['surge', 'Surge', 'INI 配置'],
  ['xray', 'Xray', 'Base64 订阅']
];

const InputPanel = ({ t }) => (
  <form class="surface source" {...{'x-on:submit.prevent': 'submitForm()'}}>
    <div class="panel-heading">
      <h2><label for="input">{t('shareUrls')}</label></h2>
      <div class="inline-actions">
        <button class="action quiet" type="button" x-show="input.length" x-cloak x-on:click="clearAll()" x-bind:disabled="savingSubscription">
          {t('clearInput')}
        </button>
        <button class="action outline" type="button" x-on:click="pasteInput()">
          <i class="fa-regular fa-clipboard" aria-hidden="true"></i>{t('paste')}
        </button>
      </div>
    </div>
    <textarea
      id="input" name="input" x-ref="inputTextarea" x-model="input" class="source-input"
      rows={11} spellcheck="false" aria-describedby="input-hint" autocapitalize="none"
      placeholder={t('urlPlaceholder')} required
    ></textarea>
    <div class="input-meta">
      <p class="fine" id="input-hint">{t('sourceHint')}</p>
      <span class="fine count" x-text="sourceLineCount + ' 行内容'" x-cloak></span>
    </div>
    <p class="fine inline-feedback" role="status" x-text="pasteFeedback"></p>
    <button class="settings-entry" type="button" x-on:click="navigate('settings')">
      <span class="entry-icon"><i class="fa-solid fa-sliders" aria-hidden="true"></i></span>
      <span>
        <strong>{t('conversionSettings')}</strong>
        <span class="fine" x-text="settingsSummary" x-cloak></span>
      </span>
      <i class="fa-solid fa-chevron-right" aria-hidden="true"></i>
    </button>
    <button class="action primary convert-action" type="submit" x-bind:disabled="loading || savingSubscription">
      <span x-text="loading ? processingText : convertText">{t('convert')}</span>
      <i class="fa-solid fa-arrow-right" aria-hidden="true"></i>
    </button>
  </form>
);

const ResultPanel = ({ t }) => (
  <section class="surface output" aria-labelledby="output-title" x-ref="subscriptionResults">
    <div class="panel-heading">
      <h2 id="output-title">{t('conversionResults')}</h2>
      <span class="result-state" x-show="generatedLinks" x-cloak>
        <i class="fa-regular fa-circle-check" aria-hidden="true"></i>{t('linksReady')}
      </span>
    </div>
    <div class="empty-result" x-show="!generatedLinks">
      <i class="fa-solid fa-link" aria-hidden="true"></i>
      <p>{t('emptyResults')}</p>
    </div>
    <div x-show="generatedLinks" x-cloak>
      <ul class="format-list">
        {LINK_FIELDS.map(([format, label, detail]) => (
          <li key={format}>
            <button class="format-name" type="button" x-on:click={`toggleLink('${format}')`}
              x-bind:aria-expanded={`isLinkVisible('${format}') ? 'true' : 'false'`} aria-controls={`link-${format}`}>
              <strong>{label}<i class="fa-solid fa-chevron-down" aria-hidden="true"></i></strong>
              <span>{detail}</span>
            </button>
            <button class="action outline" type="button" x-on:click={`copyLink('${format}')`}
              aria-label={`复制 ${label} 链接`} x-bind:disabled="savingSubscription">
              <i class="fa-regular" x-bind:class={`copiedFormat === '${format}' ? 'fa-circle-check' : 'fa-copy'`} aria-hidden="true"></i>
              <span x-text={`copiedFormat === '${format}' ? '${t('copied')}' : '${t('copyLink')}'`}>{t('copyLink')}</span>
            </button>
            <input id={`link-${format}`} class="link-field" type="text" readonly
              aria-label={`${label} 链接`} x-show={`isLinkVisible('${format}')`}
              x-bind:value={`displayedLinks?.${format} || ''`} />
          </li>
        ))}
      </ul>
      <div class="output-actions">
        <button class="action plain-accent" type="button" x-on:click="$refs.saveDialog.showModal()" x-bind:disabled="savingSubscription">
          <i class="fa-regular fa-bookmark" aria-hidden="true"></i>{t('saveAndShorten')}
        </button>
        <button class="action quiet" type="button" x-show="shortenedLinks" x-on:click="showShortLinks = !showShortLinks" x-bind:disabled="savingSubscription">
          <span x-show="showShortLinks">{t('showFullLinks')}</span>
          <span x-show="!showShortLinks">{t('showShortLinks')}</span>
        </button>
      </div>
      <p class="fine inline-feedback" role="status" x-text="localSubscriptionStatus"></p>
    </div>
    <span class="visually-hidden" role="status" x-text="copyFeedback"></span>
  </section>
);

const BackToConvert = ({ t }) => (
  <button class="action quiet back" type="button" x-on:click="navigate('convert')">
    <i class="fa-solid fa-arrow-left" aria-hidden="true"></i>{t('backToConversion')}
  </button>
);

const SavedSubscriptions = ({ t }) => (
  <section data-screen="saved" aria-labelledby="saved-title" x-show="screen === 'saved'" x-cloak>
    <BackToConvert t={t} />
    <div class="page-heading section-heading">
      <h1 id="saved-title" tabindex="-1">{t('localSubscriptions')}</h1>
      <p>{t('savedOnThisBrowser')}</p>
    </div>
    <div class="surface saved-list">
      <p x-show="!savedSubscriptionKeys.length && !localSubscriptionListError">{t('localSubscriptionsEmpty')}</p>
      <p x-show="localSubscriptionListError" class="error-text" role="status" x-text="localSubscriptionListError"></p>
      <ul x-show="savedSubscriptionKeys.length">
        <template x-for="key in savedSubscriptionKeys" x-bind:key="key">
          <li class="saved-item">
            <code x-text="key"></code>
            <div class="inline-actions">
              <button class="action outline" type="button" x-on:click="if (loadLocalSubscription(key)) navigate('convert')" x-bind:disabled="savingSubscription">
                {t('loadLocalSubscription')}
              </button>
              <button class="action quiet danger" type="button" x-on:click="removeLocalSubscription(key)" x-bind:disabled="savingSubscription">
                {t('removeLocalSubscription')}
              </button>
            </div>
          </li>
        </template>
      </ul>
    </div>
  </section>
);

const SaveSubscriptionDialog = ({ t }) => (
  <dialog x-ref="saveDialog" aria-labelledby="save-subscription-title" {...{'x-on:cancel': 'if (savingSubscription) $event.preventDefault()'}}>
    <form {...{'x-on:submit.prevent': 'saveSubscription()'}}>
      <div class="panel-heading">
        <h2 id="save-subscription-title">{t('saveSubscriptionTitle')}</h2>
        <button class="action square" type="button" x-on:click="$refs.saveDialog.close()" x-bind:disabled="savingSubscription" aria-label={t('close')}>
          <i class="fa-solid fa-xmark" aria-hidden="true"></i>
        </button>
      </div>
      <label class="field" for="local-subscription-key">{t('localSubscriptionKey')}
        <input id="local-subscription-key" type="text" x-model="customShortCode" x-bind:disabled="savingSubscription"
          x-on:input="localSubscriptionStatus = ''" placeholder={t('localSubscriptionKeyPlaceholder')}
          autocapitalize="none" spellcheck="false" autocomplete="off" autofocus />
      </label>
      <p class="fine inline-feedback">{t('localSubscriptionSaveHint')}</p>
      <p class="fine inline-feedback" role="status" x-text="localSubscriptionStatus"></p>
      <div class="dialog-actions">
        <button class="action quiet" type="button" x-on:click="$refs.saveDialog.close()" x-bind:disabled="savingSubscription">{t('cancel')}</button>
        <button class="action primary" type="submit" x-bind:disabled="savingSubscription">
          <span x-show="!savingSubscription">{t('saveAndShorten')}</span>
          <span x-show="savingSubscription">{t('savingLocalSubscription')}</span>
        </button>
      </div>
    </form>
  </dialog>
);

export const Form = ({ t, lang }) => {
  const translations = Object.fromEntries(FORM_TRANSLATIONS.map(key => [key, t(key)]));
  const scriptContent = [
    `window.APP_TRANSLATIONS = ${JSON.stringify(translations)};`,
    `window.PREDEFINED_RULE_SETS = ${JSON.stringify(PREDEFINED_RULE_SETS)};`,
    `window.APP_LANG = ${JSON.stringify(lang || 'zh-CN')};`,
    "if (typeof __name === 'undefined') { var __name = function(fn) { return fn; }; }",
    `const localSubscriptions = (${createLocalSubscriptionStore.toString()})();`,
    `(${formLogicFn.toString()})(localSubscriptions);`
  ].join('\n');

  return (
    <div class="sublink-workspace" x-data="formData()" {...{'x-on:storage.window': 'refreshLocalSubscriptions()'}}>
      <Navbar t={t} />
      <main class="shell">
        <section data-screen="convert" aria-labelledby="conversion-title" x-show="screen === 'convert'">
          <div class="page-heading">
            <h1 id="conversion-title" tabindex="-1">{t('conversionTitle')}</h1>
            <p>{t('conversionDescription')}</p>
          </div>
          <div class="workspace">
            <InputPanel t={t} />
            <ResultPanel t={t} />
          </div>
        </section>
        <section data-screen="settings" aria-labelledby="settings-title" x-show="screen === 'settings'" x-cloak>
          <BackToConvert t={t} />
          <div class="page-heading section-heading"><h1 id="settings-title" tabindex="-1">{t('conversionSettings')}</h1></div>
          <ConversionSettings t={t} />
        </section>
        <SavedSubscriptions t={t} />
      </main>
      <Footer t={t} />
      <SaveSubscriptionDialog t={t} />
      <script dangerouslySetInnerHTML={{ __html: scriptContent }} />
    </div>
  );
};
