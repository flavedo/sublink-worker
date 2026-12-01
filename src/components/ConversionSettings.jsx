/** @jsxRuntime automatic */
/** @jsxImportSource hono/jsx */
import { UNIFIED_RULES } from '../config/index.js';

const NODE_GROUPS = [
  ['autoNodeSelection', 'checkedNodes', 'includeAutoSelect'],
  ['manualNodeSelection', 'checkedManualNodes'],
  ['priorityNodeSelection', 'checkedPriorityNodes', 'includePrioritySelect']
];

const RESIDENTIAL_COUNTRIES = [
  ['ALL', '全部地区'], ['JP', '日本'], ['KR', '韩国'], ['US', '美国'], ['HK', '香港'],
  ['TW', '台湾'], ['SG', '新加坡'], ['GB', '英国'], ['DE', '德国'], ['FR', '法国'],
  ['NL', '荷兰'], ['CA', '加拿大'], ['AU', '澳大利亚'], ['TH', '泰国'], ['VN', '越南'],
  ['MY', '马来西亚'], ['PH', '菲律宾'], ['ID', '印尼'], ['IN', '印度'], ['RU', '俄罗斯'],
  ['UA', '乌克兰'], ['TR', '土耳其'], ['RO', '罗马尼亚'], ['BR', '巴西'], ['AR', '阿根廷'],
  ['IT', '意大利'], ['ES', '西班牙'], ['SE', '瑞典'], ['CH', '瑞士']
];

const Switch = ({ label, hint, model, onChange }) => (
  <label class="option-line">
    <span>
      <strong>{label}</strong>
      {hint && <small>{hint}</small>}
    </span>
    <input type="checkbox" role="switch" x-model={model} x-on:change={onChange} />
  </label>
);

const NodeChoices = ({ t, title, model, enabled }) => (
  <details class="disclosure node-group" x-data="{ groupOpen: false }" {...{'x-on:toggle.self': 'groupOpen = $el.open'}}>
    <summary>
      <span>{title}</span>
      <small class="fine" x-text={enabled ? `${enabled} ? $el.dataset.on : $el.dataset.off` : undefined}
        data-on={t('groupEnabled')} data-off={t('groupDisabled')}>{t('groupEnabled')}</small>
      <i class="fa-solid fa-chevron-down" aria-hidden="true"></i>
    </summary>
    {enabled && <Switch label={t(enabled)} model={enabled} />}
    <template x-if={enabled ? `groupOpen && ${enabled}` : 'groupOpen'}>
      <div class="node-choices">
        <p x-show="!input.trim()" class="fine">{t('nodesRequireInput')}</p>
        <p x-show="nodesStatus === 'loading'" class="fine" role="status">{t('loadingNodes')}</p>
        <p x-show="input.trim() && nodesStatus === 'ready' && !nodes.length" class="fine">{t('noSourceNodes')}</p>
        <div x-show="nodesStatus === 'error'" class="node-toolbar">
          <p class="fine" role="status">{t('loadNodesFailed')}</p>
          <button type="button" class="action outline" x-on:click="loadNodes()">{t('refresh')}</button>
        </div>
        <div x-show="nodesStatus === 'ready' && nodes.length">
          <div class="node-toolbar">
            <span class="fine count" x-text={`'已选 ' + ${model}.length + ' / ' + nodes.length`}></span>
            <div class="inline-actions">
              <button type="button" class="action quiet" x-on:click={`${model} = [...nodes]; invalidateResults()`}>{t('selectAll')}</button>
              <button type="button" class="action quiet" x-on:click={`${model} = []; invalidateResults()`}>{t('selectNone')}</button>
            </div>
          </div>
          <div class="node-grid">
            <template x-for="node in nodes" x-bind:key="node">
              <label>
                <input type="checkbox" x-bind:value="node" x-model={model} />
                <span x-text="nodeLabel(node)" x-bind:title="node"></span>
              </label>
            </template>
          </div>
        </div>
      </div>
    </template>
  </details>
);

const SettingsSection = ({ title, summary, binding, children }) => (
  <details class="settings-section">
    <summary>
      <span><strong>{title}</strong><small class="fine" x-text={binding}>{summary}</small></span>
      <i class="fa-solid fa-chevron-down" aria-hidden="true"></i>
    </summary>
    <div class="settings-body">{children}</div>
  </details>
);

const NodeSettings = ({ t }) => (
  <SettingsSection title={t('nodesAndDisplay')} summary={t('settingsSummary')} binding="settingsSummary">
    <Switch label={t('compactNodeNames')} hint={t('compactNodeNamesHint')} model="compactNames" />
    <Switch label={t('filterNoticeNodes')} hint={t('filterNoticeNodesHint')} model="filterNotices" />
    {NODE_GROUPS.map(([label, model, enabled]) => (
      <NodeChoices key={label} t={t} title={t(label)} model={model} enabled={enabled} />
    ))}
  </SettingsSection>
);

const RuleSettings = ({ t }) => (
  <SettingsSection title={t('routingRules')} summary={t('compact')}
    binding="window.APP_TRANSLATIONS[selectedPredefinedRule]">
    <label class="field">{t('rulePreset')}
      <select x-model="selectedPredefinedRule" x-on:change="applyPredefinedRule()">
        {['minimal', 'compact', 'balanced', 'comprehensive', 'custom'].map(preset => (
          <option value={preset} key={preset}>{t(preset)}</option>
        ))}
      </select>
    </label>
    <details class="disclosure">
      <summary>{t('viewAndEditRules')}</summary>
      <div class="node-grid rule-grid">
        {UNIFIED_RULES.map(rule => (
          <label key={rule.name}>
            <input type="checkbox" value={rule.name} x-model="selectedRules" x-on:change="selectedPredefinedRule = 'custom'" />
            <span>{t(`outboundNames.${rule.name}`)}</span>
          </label>
        ))}
      </div>
    </details>
  </SettingsSection>
);

const CompatibilitySettings = ({ t }) => (
  <SettingsSection title={t('compatibilitySettings')} summary={t('compatibilitySummary')}>
    <Switch label={t('skipCertVerify')} hint={t('skipCertVerifyTip')} model="skipCertVerify" />
    <Switch label={t('enableClashUI')} model="enableClashUI" />
    <div x-show="enableClashUI" class="field-grid">
      <label class="field">{t('externalController')}
        <input type="text" x-model="externalController" placeholder={t('externalControllerPlaceholder')} />
      </label>
      <label class="field">{t('externalUiDownloadUrl')}
        <input type="text" x-model="externalUiDownloadUrl" placeholder={t('externalUiDownloadUrlPlaceholder')} />
      </label>
    </div>
    <label class="field">{t('UASettings')}
      <input type="text" x-model="customUA" placeholder={t('UAtip')} />
    </label>
    <details class="disclosure" x-bind:open="currentConfigId ? true : null">
      <summary>{t('baseConfigSettings')}</summary>
      <label class="field">{t('baseConfigType')}
        <select x-model="configType">
          <option value="singbox">Sing-box</option><option value="clash">Clash</option><option value="surge">Surge</option>
        </select>
      </label>
      <label class="field">{t('baseConfigContent')}
        <textarea rows={5} x-model="configEditor" spellcheck="false"></textarea>
      </label>
      <p class="fine inline-feedback" x-show="currentConfigId" x-text="'ID · ' + currentConfigId"></p>
      <p class="inline-feedback" role="status" x-bind:class="configValidationState === 'error' ? 'error-text' : 'fine'" x-text="configValidationMessage"></p>
      <div class="inline-actions accessory">
        <button type="button" class="action outline" x-on:click="validateBaseConfig()" x-bind:disabled="savingConfig">{t('validateConfig')}</button>
        <button type="button" class="action outline" x-on:click="saveBaseConfig()" x-bind:disabled="savingConfig">
          <span x-show="!savingConfig">{t('saveConfig')}</span><span x-show="savingConfig">{t('savingConfig')}</span>
        </button>
        <button type="button" class="action quiet danger" x-show="configEditor || currentConfigId" x-on:click="clearBaseConfig()" x-bind:disabled="savingConfig">{t('clearConfig')}</button>
      </div>
    </details>
  </SettingsSection>
);

const ResidentialSettings = ({ t }) => (
  <SettingsSection title={t('residentialSettings')} summary={t('groupDisabled')}
    binding={`enableResidential ? '${t('groupEnabled')}' : '${t('groupDisabled')}'`}>
    <Switch label={t('enableResidential')} hint={t('residentialFormatHint')} model="enableResidential"
      onChange="if (enableResidential) loadResidentialChoices()" />
    <div x-show="enableResidential">
      <div class="field-grid">
        <label class="field">{t('residentialFront')}
          <select x-model="residentialFront">
            <option value="node-select">{t('followNodeSelect')}</option>
            <option value="auto-select">{t('followAutoSelect')}</option>
            <optgroup label={t('shareUrls')} x-show="nodes.length">
              <template x-for="node in nodes" x-bind:key="node">
                <option x-bind:value="node" x-text="nodeLabel(node)"></option>
              </template>
            </optgroup>
          </select>
        </label>
        <label class="field">{t('residentialMode')}
          <select x-model="residentialMode" x-on:change="loadResidentialChoices()">
            <option value="dynamic">{t('residentialModeDynamic')}</option>
            <option value="manual">{t('residentialModeManual')}</option>
          </select>
        </label>
      </div>
      <fieldset class="country-picker">
        <legend>{t('residentialCountry')}</legend>
        <div class="inline-actions">
          {RESIDENTIAL_COUNTRIES.map(([code, label]) => (
            <button key={code} type="button" class="action outline"
              x-on:click={`toggleResidentialCountry('${code}'); invalidateResults()`}
              x-bind:aria-pressed={`isResidentialCountrySelected('${code}') ? 'true' : 'false'`}>{label}</button>
          ))}
        </div>
      </fieldset>
      <label class="field">{t('residentialCount')}
        <select {...{'x-model.number': 'residentialCount'}} x-on:change="if (residentialMode === 'manual') fetchResidentialNodes()">
          {[1, 2, 3, 5].map(count => <option key={count} value={count}>{count}</option>)}
        </select>
      </label>
      <div x-show="residentialMode === 'manual'" class="residential-choices">
        <div class="node-toolbar">
          <h3>{t('residentialNodesTitle')}</h3>
          <span class="fine count" x-text="'已选 ' + selectedResidentialIps.length + ' / ' + residentialNodes.length"></span>
          <div class="inline-actions">
            <button type="button" class="action quiet" x-show="residentialNodes.length" x-on:click="checkAllResidentialNodes(); invalidateResults()">{t('selectAll')}</button>
            <button type="button" class="action quiet" x-show="residentialNodes.length" x-on:click="checkTopResidentialNodes(5); invalidateResults()">{t('selectTopFive')}</button>
            <button type="button" class="action quiet" x-show="residentialNodes.length" x-on:click="checkNoResidentialNodes(); invalidateResults()">{t('selectNone')}</button>
            <button type="button" class="action outline" x-on:click="fetchResidentialNodes(true)" x-bind:disabled="loadingResidentialNodes">{t('refresh')}</button>
          </div>
        </div>
        <p class="fine" role="status" x-show="loadingResidentialNodes">{t('fetchingResidentialNodes')}</p>
        <p class="fine" x-show="!loadingResidentialNodes && !residentialNodes.length">{t('noResidentialNodesFound')}</p>
        <div x-show="!loadingResidentialNodes && residentialNodes.length" class="node-grid">
          <template x-for="node in residentialNodes" x-bind:key="node.id || node.ip + ':' + node.port">
            <label>
              <input type="checkbox" x-bind:value="node.id || node.ip + ':' + node.port" x-model="selectedResidentialIps" />
              <span>
                <strong x-text="(node.flag || '') + ' ' + node.ip"></strong>
                <small x-text="[node.countryName, node.ping ? node.ping + ' ms' : 'TCP', node.speedFormatted].filter(Boolean).join(' · ')"></small>
              </span>
            </label>
          </template>
        </div>
      </div>
    </div>
  </SettingsSection>
);

export const ConversionSettings = ({ t }) => (
  <section class="advanced-settings" aria-labelledby="advanced-settings-title">
    <div class="rail-heading">
      <h2 id="advanced-settings-title"><i class="fa-solid fa-sliders" aria-hidden="true"></i>{t('conversionSettings')}</h2>
    </div>
    <fieldset class="settings-fields" aria-labelledby="advanced-settings-title" x-bind:disabled="savingSubscription"
      x-on:change="invalidateResults()">
      <NodeSettings t={t} />
      <RuleSettings t={t} />
      <CompatibilitySettings t={t} />
      <ResidentialSettings t={t} />
    </fieldset>
  </section>
);
