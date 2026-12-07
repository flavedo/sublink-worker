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

const NodeChoices = ({ t, model, enabled }) => (
  <template x-if={`settingsOpen && settingsPanel === 'nodes' && nodeGroup === '${model}'`}>
    <div>
      {enabled === 'includePrioritySelect' && <Switch label={t(enabled)} model={enabled} />}
      <div class="node-choices" x-show={enabled}>
        <p x-show="!input.trim()" class="fine">{t('nodesRequireInput')}</p>
        <p x-show="nodesStatus === 'loading'" class="fine" role="status">{t('loadingNodes')}</p>
        <p x-show="input.trim() && nodesStatus === 'ready' && !nodes.length" class="fine">{t('noSourceNodes')}</p>
        <div x-show="nodesStatus === 'error'" class="node-toolbar">
          <p class="fine" role="status">{t('loadNodesFailed')}</p>
          <button type="button" class="action outline" x-on:click="loadNodes()">{t('refresh')}</button>
        </div>
        <div x-show="nodesStatus === 'ready' && nodes.length">
          <div class="node-toolbar node-selection-toolbar">
            <span class="fine count" x-text={`'已选 ' + ${model}.length + ' / ' + nodes.length`}></span>
            <div class="inline-actions">
              <button type="button" class="action quiet" x-on:click={`${model} = [...nodes]; invalidateResults()`}>{t('selectAll')}</button>
              <button type="button" class="action quiet" x-on:click={`${model} = []; invalidateResults()`}>{t('selectNone')}</button>
            </div>
          </div>
          <div class="node-grid">
            <template x-for="node in nodes" x-bind:key="node">
              <label class="node-option" x-bind:class={`{ selected: ${model}.includes(node) }`}>
                <input type="checkbox" x-bind:value="node" x-model={model} />
                <span x-text="nodeLabel(node)" x-bind:title="node"></span>
              </label>
            </template>
          </div>
        </div>
      </div>
    </div>
  </template>
);

const NodeDisplaySettings = ({ t }) => (
  <div class="settings-field-grid">
    <Switch label={t('compactNodeNames')} hint={t('compactNodeNamesHint')} model="compactNames" />
    <Switch label={t('filterNoticeNodes')} hint={t('filterNoticeNodesHint')} model="filterNotices" />
  </div>
);

const NodeSettings = ({ t }) => (
  <>
    <Switch label={t('includeAutoSelect')} model="includeAutoSelect" />
    <div class="node-group-nav" role="group" aria-label={t('nodeGroups')}>
      {NODE_GROUPS.map(([label, model]) => (
        <button key={model} class="action quiet" type="button" x-on:click={`nodeGroup = '${model}'`}
          x-bind:aria-pressed={`String(nodeGroup === '${model}')`}>{t(label)}</button>
      ))}
    </div>
    {NODE_GROUPS.map(([label, model, enabled]) => (
      <NodeChoices key={label} t={t} model={model} enabled={enabled} />
    ))}
  </>
);

const RuleSettings = ({ t }) => (
  <>
    <Switch label={t('rejectQuic')} hint={t('rejectQuicHint')} model="rejectQuic" />
    <label class="field">{t('rulePreset')}
      <select x-model="selectedPredefinedRule" x-on:change="applyPredefinedRule()">
        {['minimal', 'compact', 'balanced', 'comprehensive', 'custom'].map(preset => (
          <option value={preset} key={preset}>{t(preset)}</option>
        ))}
      </select>
    </label>
    <details class="disclosure" open>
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
  </>
);

const CompatibilitySettings = ({ t }) => (
  <>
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
  </>
);

const ResidentialSettings = ({ t }) => (
  <>
    <Switch label={t('enableResidential')} hint={t('residentialFormatHint')} model="enableResidential"
      onChange="if (enableResidential) loadResidentialChoices()" />
    <div x-show="enableResidential">
      <div class="field-grid">
        <label class="field">{t('residentialFront')}
          <select x-model="residentialFront">
            <option value="node-select">{t('followNodeSelect')}</option>
            <option value="auto-select" x-bind:disabled="!includeAutoSelect">{t('followAutoSelect')}</option>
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
        <div class="node-toolbar node-selection-toolbar">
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
            <label class="node-option" x-bind:class={`{ selected: selectedResidentialIps.includes(node.id || node.ip + ':' + node.port) }`}>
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
  </>
);

const SETTINGS_PANELS = [
  ['nodes', 'nodeSelection', 'fa-list-check', NodeSettings],
  ['display', 'nodeDisplay', 'fa-eye', NodeDisplaySettings],
  ['rules', 'routingRules', 'fa-code-branch', RuleSettings],
  ['compatibility', 'compatibilitySettings', 'fa-sliders', CompatibilitySettings],
  ['residential', 'residentialSettings', 'fa-house', ResidentialSettings]
];

export const SettingsButton = ({ t }) => (
  <section class="workspace-card settings-module" aria-labelledby="settings-module-title">
    <div class="section-heading">
      <h2 id="settings-module-title"><i class="fa-solid fa-sliders" aria-hidden="true"></i>{t('conversionSettings')}</h2>
    </div>
    <button class="settings-trigger" type="button" aria-haspopup="dialog" aria-controls="settings-dialog"
      x-on:click="openSettings()" x-bind:disabled="savingSubscription">
      <span class="settings-trigger-icon"><i class="fa-solid fa-sliders" aria-hidden="true"></i></span>
      <span class="settings-trigger-copy">
        <strong>{t('openSettings')}</strong>
        <small>{t('settingsSummary')}</small>
      </span>
      <i class="fa-solid fa-chevron-right" aria-hidden="true"></i>
    </button>
  </section>
);

export const SettingsDialog = ({ t }) => (
  <dialog id="settings-dialog" class="settings-dialog" x-ref="settingsDialog" aria-labelledby="advanced-settings-title"
    x-on:close="settingsOpen = false">
    <div class="settings-layout">
      <header class="settings-header">
        <h2 id="advanced-settings-title">{t('conversionSettings')}</h2>
        <button class="action square" type="button" x-on:click="$refs.settingsDialog.close()"
          aria-label={t('close')} autofocus><i class="fa-solid fa-xmark" aria-hidden="true"></i></button>
      </header>
      <div class="settings-main">
        <nav class="settings-nav" aria-label={t('conversionSettings')}>
          {SETTINGS_PANELS.map(([id, label, icon]) => (
            <button key={id} id={`settings-nav-${id}`} class="action quiet" type="button"
              aria-controls={`settings-panel-${id}`} x-on:click={`selectSettingsPanel('${id}')`}
              x-bind:aria-pressed={`String(settingsPanel === '${id}')`}>
              <i class={`fa-solid ${icon}`} aria-hidden="true"></i>{t(label)}
            </button>
          ))}
        </nav>
        <div class="settings-content" x-ref="settingsContent">
          <fieldset class="settings-fields" aria-labelledby="advanced-settings-title"
            x-bind:disabled="savingSubscription" x-on:change="invalidateResults()">
            {SETTINGS_PANELS.map(([id, , , Panel]) => (
              <section key={id} id={`settings-panel-${id}`} aria-labelledby={`settings-nav-${id}`}
                x-show={`settingsPanel === '${id}'`} x-cloak>
                <Panel t={t} />
              </section>
            ))}
          </fieldset>
        </div>
      </div>
      <footer class="settings-footer">
        <button class="action primary" type="button" x-on:click="$refs.settingsDialog.close()">{t('done')}</button>
      </footer>
    </div>
  </dialog>
);
