/** @jsxRuntime automatic */
/** @jsxImportSource hono/jsx */
import { UNIFIED_RULES } from '../config/index.js';

const SECTIONS = [
  ['nodes', 'nodesAndDisplay', 'fa-list-check'],
  ['rules', 'routingRules', 'fa-code-branch'],
  ['compatibility', 'compatibilitySettings', 'fa-gear'],
  ['residential', 'residentialSettings', 'fa-house']
];

const NODE_GROUPS = [
  ['auto', 'autoGroup', 'checkedNodes', 'includeAutoSelect', 'includeAutoSelect'],
  ['manual', 'manualGroup', 'checkedManualNodes'],
  ['priority', 'priorityGroup', 'checkedPriorityNodes', 'includePrioritySelect', 'includePrioritySelect']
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

const NodeChoices = ({ t, group, model, enabled, label }) => (
  <div x-show={`nodeGroup === '${group}'`}>
    {enabled && <Switch label={t(label)} model={enabled} />}
    <template x-if={`screen === 'settings' && settingsTab === 'nodes' && nodeGroup === '${group}'` + (enabled ? ` && ${enabled}` : '')}>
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
  </div>
);

const NodeSettings = ({ t }) => (
  <div x-show="settingsTab === 'nodes'">
    <h2>{t('nodesAndDisplay')}</h2>
    <Switch label={t('compactNodeNames')} hint={t('compactNodeNamesHint')} model="compactNames" />
    <Switch label={t('filterNoticeNodes')} hint={t('filterNoticeNodesHint')} model="filterNotices" />
    <h3 class="group-heading">{t('nodeGroups')}</h3>
    <div class="segments" role="group" aria-label={t('nodeGroups')}>
      {NODE_GROUPS.map(([group, label]) => (
        <button type="button" key={group} x-on:click={`nodeGroup = '${group}'`}
          x-bind:aria-pressed={`nodeGroup === '${group}' ? 'true' : 'false'`}>{t(label)}</button>
      ))}
    </div>
    {NODE_GROUPS.map(([group, , model, enabled, label]) => (
      <NodeChoices key={group} t={t} group={group} model={model} enabled={enabled} label={label} />
    ))}
  </div>
);

const RuleSettings = ({ t }) => (
  <div x-show="settingsTab === 'rules'">
    <h2>{t('routingRules')}</h2>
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
    <details class="disclosure">
      <summary>{t('subconverterConfigTitle')}</summary>
      <p class="fine inline-feedback">{t('subconverterConfigDesc')}</p>
      <input type="text" class="link-field" readonly aria-label={t('subconverterConfigTitle')}
        x-ref="subconverterLink" x-bind:value="getSubconverterUrl()" />
      <div class="inline-actions accessory">
        <button type="button" class="action outline" x-on:click="copySubconverterUrl()">
          <i class="fa-regular fa-copy" aria-hidden="true"></i>
          <span x-show="!subconverterCopied">{t('copySubconverterUrl')}</span>
          <span x-show="subconverterCopied">{t('copiedSubconverterUrl')}</span>
        </button>
      </div>
    </details>
  </div>
);

const CompatibilitySettings = ({ t }) => (
  <div x-show="settingsTab === 'compatibility'">
    <h2>{t('compatibilitySettings')}</h2>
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
  </div>
);

const ResidentialSettings = ({ t }) => (
  <div x-show="settingsTab === 'residential'">
    <h2>{t('residentialSettings')}</h2>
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
  </div>
);

export const ConversionSettings = ({ t }) => (
  <div class="settings-layout">
    <nav class="settings-nav" aria-label={t('conversionSettings')}>
      {SECTIONS.map(([section, label, icon]) => (
        <button type="button" key={section} x-on:click={`settingsTab = '${section}'; if (settingsTab === 'residential' && enableResidential) loadResidentialChoices()`}
          x-bind:aria-pressed={`settingsTab === '${section}' ? 'true' : 'false'`}>
          <i class={`fa-solid ${icon}`} aria-hidden="true"></i>{t(label)}
        </button>
      ))}
    </nav>
    <div class="surface preferences" x-on:change="invalidateResults()">
      <NodeSettings t={t} />
      <RuleSettings t={t} />
      <CompatibilitySettings t={t} />
      <ResidentialSettings t={t} />
      <div class="preferences-footer">
        <button class="action primary" type="button" x-on:click="navigate('convert')">{t('done')}</button>
      </div>
    </div>
  </div>
);
