export const formLogicFn = (localSubscriptions) => {
    const linkFormats = { xray: 'x', singbox: 'b', clash: 'c', surge: 's' };
    const buildLinks = (queryString, key) => Object.fromEntries(
        Object.entries(linkFormats).map(([format, prefix]) => [
            format,
            key
                ? `${window.location.origin}/${prefix}/${key}`
                : `${window.location.origin}/${format}${queryString}`
        ])
    );

    window.formData = function () {
        // Inline parseSurgeConfigInput to make it available in toString()
        const parseSurgeValue = (rawValue = '') => {
            const trimmed = rawValue.trim();
            if (trimmed === '') return '';
            const unquoted = trimmed.replace(/^"(.*)"$/, '$1');
            const lower = unquoted.toLowerCase();
            if (lower === 'true') return true;
            if (lower === 'false') return false;
            if (/^-?\d+(\.\d+)?$/.test(unquoted)) return Number(unquoted);
            return unquoted;
        };

        const convertSurgeIniToJson = (content) => {
            const lines = content.split(/\r?\n/);
            const config = {};
            let currentSection = null;
            const ensureObject = (key) => {
                if (!config[key]) config[key] = {};
                return config[key];
            };
            const ensureArray = (key) => {
                if (!config[key]) config[key] = [];
                return config[key];
            };
            for (const rawLine of lines) {
                const line = rawLine.trim();
                if (!line || line.startsWith(';') || line.startsWith('#')) continue;
                const sectionMatch = line.match(/^\[(.+)]$/);
                if (sectionMatch) {
                    currentSection = sectionMatch[1].trim();
                    continue;
                }
                if (!currentSection) continue;
                const sectionName = currentSection.toLowerCase();
                if (sectionName === 'general' || sectionName === 'replica') {
                    const equalsIndex = line.indexOf('=');
                    if (equalsIndex === -1) continue;
                    const key = line.slice(0, equalsIndex).trim();
                    const value = line.slice(equalsIndex + 1).trim();
                    if (!key) continue;
                    const target = ensureObject(sectionName);
                    target[key] = parseSurgeValue(value);
                } else if (sectionName === 'proxy') {
                    ensureArray('proxies').push(line);
                } else if (sectionName === 'proxy group') {
                    ensureArray('proxy-groups').push(line);
                } else if (sectionName === 'rule') {
                    ensureArray('rules').push(line);
                } else {
                    ensureArray(sectionName).push(line);
                }
            }
            if (!config.general && !config.replica && !config.proxies && !config['proxy-groups']) {
                throw new Error('Unable to parse Surge INI content');
            }
            return config;
        };

        const parseSurgeConfigInput = (content) => {
            const trimmed = content.trim();
            if (!trimmed) throw new Error('Config content is empty');
            try {
                return { configObject: JSON.parse(trimmed), convertedFromIni: false };
            } catch {
                const converted = convertSurgeIniToJson(content);
                return { configObject: converted, convertedFromIni: true };
            }
        };

        return {
            input: '',
            showAdvanced: false,
            // Accordion states for each section (二级手风琴状态)
            accordionSections: {
                rules: true,        // 规则选择 - 默认展开
                general: false,     // 通用设置
                ua: false          // User Agent
            },
            selectedRules: [],
            selectedPredefinedRule: 'compact',
            subconverterCopied: false,
            includeAutoSelect: true,
            includePrioritySelect: false,
            enableClashUI: false,
            externalController: '',
            externalUiDownloadUrl: '',
            skipCertVerify: false,
            configType: 'singbox',
            configEditor: '',
            savingConfig: false,
            currentConfigId: '',
            saveConfigText: '',
            savingConfigText: '',
            configContentRequiredText: '',
            configSaveFailedText: '',
            configValidationState: '',
            configValidationMessage: '',
            customUA: '',
            loading: false,
            generatedLinks: null,
            shortenedLinks: null,
            showShortLinks: false,
            get displayedLinks() {
                return this.showShortLinks ? this.shortenedLinks : this.generatedLinks;
            },
            savingSubscription: false,
            savedSubscriptionKeys: [],
            localSubscriptionStatus: '',
            localSubscriptionListError: '',
            restoredSubscriptionInput: null,
            customShortCode: '',
            parsingUrl: false,
            parseDebounceTimer: null,
            autoNodesOpen: false,
            manualNodesOpen: false,
            nodes: [],
            nodeLabels: {},
            nodesQuery: '',
            pendingNodeSelection: null,
            filterNotices: false,
            compactNames: false,
            noticeKeywords: '',
            checkedNodes: [],
            checkedManualNodes: [],
            nodesTimer: null,
            // Residential Proxy state
            enableResidential: false,
            residentialFront: 'node-select',
            residentialMode: 'dynamic',
            selectedResidentialCountries: ['ALL'],
            residentialCountry: 'ALL',
            residentialCount: 2,
            residentialNodes: [],
            selectedResidentialIps: [],
            loadingResidentialNodes: false,
            residentialNodesFetched: false,
            // These will be populated from window.APP_TRANSLATIONS
            processingText: '',
            convertText: '',

            init() {
                // Load translations
                if (window.APP_TRANSLATIONS) {
                    this.processingText = window.APP_TRANSLATIONS.processing;
                    this.convertText = window.APP_TRANSLATIONS.convert;
                    this.saveConfigText = window.APP_TRANSLATIONS.saveConfig;
                    this.savingConfigText = window.APP_TRANSLATIONS.savingConfig;
                    this.configContentRequiredText = window.APP_TRANSLATIONS.configContentRequired;
                    this.configSaveFailedText = window.APP_TRANSLATIONS.configSaveFailed;
                }

                // Load saved data
                this.input = localStorage.getItem('inputTextarea') || '';
                this.showAdvanced = localStorage.getItem('advancedToggle') === 'true';
                this.includeAutoSelect = localStorage.getItem('includeAutoSelect') !== 'false';
                this.includePrioritySelect = localStorage.getItem('includePrioritySelect') === 'true';
                this.enableClashUI = localStorage.getItem('enableClashUI') === 'true';
                this.externalController = localStorage.getItem('externalController') || '';
                this.externalUiDownloadUrl = localStorage.getItem('externalUiDownloadUrl') || '';
                this.skipCertVerify = localStorage.getItem('skipCertVerify') === 'true';
                this.customUA = localStorage.getItem('userAgent') || '';
                this.loadNodes();
                this.configEditor = localStorage.getItem('configEditor') || '';
                this.configType = localStorage.getItem('configType') || 'singbox';
                this.customShortCode = localStorage.getItem('customShortCode') || '';
                this.refreshLocalSubscriptions();
                this.autoNodesOpen = localStorage.getItem('autoNodesOpen') === 'true';
                this.manualNodesOpen = localStorage.getItem('manualNodesOpen') === 'true';

                // Load residential proxy preferences
                this.enableResidential = localStorage.getItem('enableResidential') === 'true';
                this.residentialFront = localStorage.getItem('residentialFront') || 'node-select';
                this.residentialMode = localStorage.getItem('residentialMode') || 'dynamic';
                try {
                    const savedCountries = localStorage.getItem('selectedResidentialCountries');
                    if (savedCountries) {
                        const parsed = JSON.parse(savedCountries);
                        if (Array.isArray(parsed) && parsed.length > 0) {
                            this.selectedResidentialCountries = parsed;
                            this.residentialCountry = parsed.join(',');
                        }
                    } else {
                        const savedCountry = localStorage.getItem('residentialCountry');
                        if (savedCountry) {
                            const list = savedCountry.split(',').map(s => s.trim()).filter(Boolean);
                            if (list.length > 0) {
                                this.selectedResidentialCountries = list;
                                this.residentialCountry = list.join(',');
                            }
                        }
                    }
                } catch (_) {}
                this.residentialCount = parseInt(localStorage.getItem('residentialCount'), 10) || 2;
                try {
                    const savedIps = localStorage.getItem('selectedResidentialIps');
                    if (savedIps) this.selectedResidentialIps = JSON.parse(savedIps);
                } catch (_) {}

                const initialUrlParams = new URLSearchParams(window.location.search);
                this.currentConfigId = initialUrlParams.get('configId') || '';

                // Load accordion states
                const savedAccordion = localStorage.getItem('accordionSections');
                if (savedAccordion) {
                    try {
                        this.accordionSections = JSON.parse(savedAccordion);
                    } catch (e) {
                        // If parsing fails, keep defaults
                    }
                }

                // Initialize rules
                this.applyPredefinedRule();

                // Auto-resize the input textarea once initial value is loaded
                this.$nextTick(() => this.autoResizeTextarea());

                // Watchers to save state
                this.$watch('input', val => {
                    localStorage.setItem('inputTextarea', val);
                    if (this.restoredSubscriptionInput !== val) {
                        this.restoredSubscriptionInput = null;
                        this.pendingNodeSelection = null;
                        this.handleInputChange(val);
                    }
                    this.$nextTick(() => this.autoResizeTextarea());
                    this.loadNodes();
                });
                this.$watch('filterNotices', () => this.loadNodes());
                this.$watch('compactNames', () => this.loadNodes());
                this.$watch('noticeKeywords', () => this.loadNodes());
                this.$watch('showAdvanced', val => localStorage.setItem('advancedToggle', val));
                this.$watch('includeAutoSelect', val => localStorage.setItem('includeAutoSelect', val));
                this.$watch('includePrioritySelect', val => localStorage.setItem('includePrioritySelect', val));
                this.$watch('enableClashUI', val => localStorage.setItem('enableClashUI', val));
                this.$watch('externalController', val => localStorage.setItem('externalController', val));
                this.$watch('externalUiDownloadUrl', val => localStorage.setItem('externalUiDownloadUrl', val));
                this.$watch('skipCertVerify', val => localStorage.setItem('skipCertVerify', val));
                this.$watch('customUA', val => localStorage.setItem('userAgent', val));
                this.$watch('configEditor', val => {
                    localStorage.setItem('configEditor', val);
                    this.resetConfigValidation();
                });
                this.$watch('configType', val => {
                    localStorage.setItem('configType', val);
                    this.resetConfigValidation();
                });
                this.$watch('customShortCode', val => localStorage.setItem('customShortCode', val));
                this.$watch('autoNodesOpen', val => localStorage.setItem('autoNodesOpen', val));
                this.$watch('manualNodesOpen', val => localStorage.setItem('manualNodesOpen', val));
                this.$watch('accordionSections', val => localStorage.setItem('accordionSections', JSON.stringify(val)), { deep: true });
                // Remember the user's Auto Select node choices.
                // All nodes selected (the default) clears the record; any other
                // selection is persisted by node name and restored on next load.
                this.$watch('checkedNodes', val => {
                    if (!this.nodes.length) return;
                    if (val.length >= this.nodes.length) {
                        localStorage.removeItem('selectNodesChecked');
                    } else {
                        localStorage.setItem('selectNodesChecked', JSON.stringify(val));
                    }
                }, { deep: true });

                // Remember the user's Manual Select node choices.
                this.$watch('checkedManualNodes', val => {
                    if (!this.nodes.length) return;
                    if (val.length >= this.nodes.length) {
                        localStorage.removeItem('manualNodesChecked');
                    } else {
                        localStorage.setItem('manualNodesChecked', JSON.stringify(val));
                    }
                }, { deep: true });
            },

            toggleAccordion(section) {
                this.accordionSections[section] = !this.accordionSections[section];
            },

            // Auto-grow the input textarea up to a max height, then scroll
            autoResizeTextarea() {
                const el = this.$refs.inputTextarea;
                if (!el) return;
                const maxHeight = 320;
                el.style.height = 'auto';
                el.style.height = `${Math.min(el.scrollHeight, maxHeight)}px`;
                el.style.overflowY = el.scrollHeight > maxHeight ? 'auto' : 'hidden';
            },

            // Fetch the node list parsed from the input source (debounced)
            loadNodes() {
                const val = (this.input || '').trim();
                clearTimeout(this.nodesTimer);
                if (!val) {
                    this.nodesQuery = '';
                    this.nodes = [];
                    this.nodeLabels = {};
                    this.checkedNodes = [];
                    this.checkedManualNodes = [];
                    return;
                }
                const params = new URLSearchParams({ config: val });
                if (this.customUA) params.append('ua', this.customUA);
                this.appendNodeOptions(params);
                const query = params.toString();
                this.nodesQuery = query;
                this.nodesTimer = setTimeout(async () => {
                    try {
                        const response = await fetch(`/nodes?${query}`);
                        if (!response.ok) return;
                        const data = await response.json();
                        if (query !== this.nodesQuery) return;
                        const nodes = Array.isArray(data.nodes) ? data.nodes : [];
                        this.nodes = nodes;
                        this.nodeLabels = data.nodeLabels || {};
                        const restored = this.pendingNodeSelection;
                        this.pendingNodeSelection = null;
                        const savedChecked = restored
                            ? this.matchCheckedNodes(nodes, restored.auto)
                            : this.getSavedCheckedNodes(nodes, 'selectNodesChecked');
                        this.checkedNodes = savedChecked ?? [...nodes];
                        const savedManualChecked = restored
                            ? this.matchCheckedNodes(nodes, restored.manual)
                            : this.getSavedCheckedNodes(nodes, 'manualNodesChecked');
                        this.checkedManualNodes = savedManualChecked ?? [...nodes];
                    } catch (error) {
                        console.warn('Failed to load nodes:', error);
                    }
                }, 800);
            },

            appendNodeOptions(params) {
                if (this.filterNotices) {
                    params.set('filter_notices', 'true');
                    if (this.noticeKeywords.trim()) params.set('notice_keywords', this.noticeKeywords.trim());
                }
                if (this.compactNames) params.set('compact_names', 'true');
            },

            restoreNodeOptions(params) {
                this.filterNotices = params.get('filter_notices') === 'true';
                this.compactNames = params.get('compact_names') === 'true';
                this.noticeKeywords = params.get('notice_keywords') || '';
                const auto = (params.get('selectNodes') || params.get('autoSelectNodes') || '').split(',').filter(Boolean);
                const manual = (params.get('manualNodes') || params.get('manualSelectNodes') ||
                    params.get('selectManualNodes') || '').split(',').filter(Boolean);
                this.pendingNodeSelection = { auto, manual };
                this.checkedNodes = auto;
                this.checkedManualNodes = manual;
            },

            nodeLabel(name) {
                return Object.hasOwn(this.nodeLabels, name) ? this.nodeLabels[name] : name;
            },

            checkAllNodes() {
                this.checkedNodes = [...this.nodes];
            },

            checkNoNodes() {
                this.checkedNodes = [];
            },

            checkAllManualNodes() {
                this.checkedManualNodes = [...this.nodes];
            },

            checkNoManualNodes() {
                this.checkedManualNodes = [];
            },

            async fetchResidentialNodes(force = false) {
                this.loadingResidentialNodes = true;
                try {
                    const isAll = this.selectedResidentialCountries.includes('ALL');
                    const countryParam = isAll ? '' : `&countries=${encodeURIComponent(this.selectedResidentialCountries.join(','))}`;
                    const countParam = this.residentialCount ? `&count_per_country=${this.residentialCount}` : '';
                    const refreshParam = force ? '&refresh=true' : '';
                    const res = await fetch(`/residential-nodes?limit=100${countryParam}${countParam}${refreshParam}`);
                    if (res.ok) {
                        const data = await res.json();
                        this.residentialNodes = data.nodes || [];
                        this.residentialNodesFetched = true;
                        // If no manual selection yet, default to select top nodes based on selection
                        if (this.selectedResidentialIps.length === 0 && this.residentialNodes.length > 0) {
                            const defaultCount = (this.selectedResidentialCountries.length * (this.residentialCount || 2)) || 6;
                            this.checkTopResidentialNodes(Math.min(defaultCount, this.residentialNodes.length));
                        }
                    }
                } catch (err) {
                    console.error('Failed to fetch residential nodes:', err);
                } finally {
                    this.loadingResidentialNodes = false;
                }
            },

            checkAllResidentialNodes() {
                this.selectedResidentialIps = this.residentialNodes.map(n => n.id || `${n.ip}:${n.port}`);
            },

            checkNoResidentialNodes() {
                this.selectedResidentialIps = [];
            },

            checkTopResidentialNodes(count = 5) {
                const target = this.residentialNodes.slice(0, count);
                this.selectedResidentialIps = target.map(n => n.id || `${n.ip}:${n.port}`);
            },

            isResidentialCountrySelected(code) {
                if (code === 'ALL') {
                    return this.selectedResidentialCountries.includes('ALL');
                }
                return this.selectedResidentialCountries.includes(code);
            },

            toggleResidentialCountry(code) {
                if (code === 'ALL') {
                    this.selectedResidentialCountries = ['ALL'];
                } else {
                    let current = this.selectedResidentialCountries.filter(c => c !== 'ALL');
                    if (current.includes(code)) {
                        current = current.filter(c => c !== code);
                    } else {
                        current.push(code);
                    }
                    if (current.length === 0) {
                        current = ['ALL'];
                    }
                    this.selectedResidentialCountries = current;
                }
                this.residentialCountry = this.selectedResidentialCountries.join(',');
                localStorage.setItem('selectedResidentialCountries', JSON.stringify(this.selectedResidentialCountries));
                localStorage.setItem('residentialCountry', this.residentialCountry);
                localStorage.setItem('residentialCountryExplicit', 'true');
                if (this.residentialMode === 'manual' || this.residentialNodesFetched) {
                    this.fetchResidentialNodes();
                }
            },

            setResidentialCountry(countryCode) {
                this.toggleResidentialCountry(countryCode);
            },

            // Restore previously saved checked nodes (by name) that still exist in the
            // current node list. Returns null when there is no usable saved selection.
            getSavedCheckedNodes(nodes, storageKey = 'selectNodesChecked') {
                try {
                    return this.matchCheckedNodes(nodes, JSON.parse(localStorage.getItem(storageKey)));
                } catch {
                    return null;
                }
            },

            matchCheckedNodes(nodes, saved) {
                if (!Array.isArray(nodes) || !Array.isArray(saved) || !saved.length) return null;
                const available = new Set(nodes);
                const selected = new Set(saved.map(name =>
                    typeof name === 'string' && !available.has(name) ? name.trim() : name
                ));
                const restored = nodes.filter(node => selected.has(node));
                return restored.length ? restored : null;
            },

            // Serialize the checked nodes for the selectNodes query param.
            // Empty result (all checked / no nodes) means "all nodes" on the backend.
            getSelectNodesParam() {
                if (!this.nodes.length) return '';
                if (this.checkedNodes.length >= this.nodes.length) return '';
                return this.checkedNodes.join(',');
            },

            // Serialize the checked manual nodes for the manualNodes query param.
            // Empty result (all checked / no nodes) means "all nodes" on the backend.
            getManualNodesParam() {
                if (!this.nodes.length) return '';
                if (this.checkedManualNodes.length >= this.nodes.length) return '';
                return this.checkedManualNodes.join(',');
            },

            applyPredefinedRule() {
                if (this.selectedPredefinedRule === 'custom') return;

                // PREDEFINED_RULE_SETS will be injected globally
                const rules = window.PREDEFINED_RULE_SETS;
                if (rules && rules[this.selectedPredefinedRule]) {
                    this.selectedRules = rules[this.selectedPredefinedRule];
                }
            },

            getSubconverterUrl() {
                const origin = window.location.origin;
                const params = new URLSearchParams();

                // Use preset name directly if a predefined rule set is selected
                if (this.selectedPredefinedRule && this.selectedPredefinedRule !== 'custom') {
                    params.append('selectedRules', this.selectedPredefinedRule);
                } else if (this.selectedPredefinedRule === 'custom') {
                    params.append('selectedRules', JSON.stringify(this.selectedRules));
                }


                if (!this.includeAutoSelect) {
                    params.append('include_auto_select', 'false');
                }

                if (this.includePrioritySelect) {
                    params.append('include_priority_select', 'true');
                }

                const selectNodes = this.getSelectNodesParam();
                if (selectNodes) {
                    params.append('selectNodes', selectNodes);
                }
                const manualNodes = this.getManualNodesParam();
                if (manualNodes) {
                    params.append('manualNodes', manualNodes);
                }

                // Include lang parameter so subconverter gets correct group names
                const appLang = window.APP_LANG || 'zh-CN';
                if (appLang !== 'zh-CN') {
                    params.append('lang', appLang);
                }

                const queryString = params.toString();
                return origin + '/subconverter' + (queryString ? '?' + queryString : '');
            },

            copySubconverterUrl() {
                const url = this.getSubconverterUrl();
                navigator.clipboard.writeText(url).then(() => {
                    this.subconverterCopied = true;
                    setTimeout(() => this.subconverterCopied = false, 2000);
                }).catch(() => {});
            },

            resetConfigValidation() {
                this.configValidationState = '';
                this.configValidationMessage = '';
            },

            async saveBaseConfig() {
                const content = (this.configEditor || '').trim();
                if (!content) {
                    alert(this.configContentRequiredText || window.APP_TRANSLATIONS.configContentRequired);
                    return;
                }

                let payloadContent = this.configEditor;
                if (this.configType === 'surge') {
                    try {
                        const { configObject } = parseSurgeConfigInput(this.configEditor);
                        payloadContent = JSON.stringify(configObject);
                    } catch (parseError) {
                        const prefix = window.APP_TRANSLATIONS.configValidationError || 'Config validation error:';
                        alert(`${prefix} ${parseError?.message || ''}`.trim());
                        return;
                    }
                }

                this.savingConfig = true;
                try {
                    const response = await fetch('/config', {
                        method: 'POST',
                        headers: {
                            'Content-Type': 'application/json'
                        },
                        body: JSON.stringify({
                            type: this.configType,
                            content: payloadContent
                        })
                    });
                    const responseText = await response.text();
                    if (!response.ok) {
                        throw new Error(responseText || response.statusText || 'Request failed');
                    }
                    const configId = responseText.trim();
                    if (!configId) {
                        throw new Error('Missing config ID');
                    }
                    this.currentConfigId = configId;
                    this.updateConfigIdInUrl(configId);

                    const successMessage = window.APP_TRANSLATIONS.saveConfigSuccess || 'Configuration saved successfully!';
                    alert(`${successMessage}\nID: ${configId}`);
                } catch (error) {
                    console.error('Failed to save base config:', error);
                    const errorPrefix = this.configSaveFailedText || window.APP_TRANSLATIONS.configSaveFailed || 'Failed to save configuration';
                    alert(`${errorPrefix}: ${error?.message || 'Unknown error'}`);
                } finally {
                    this.savingConfig = false;
                }
            },

            validateBaseConfig() {
                const content = (this.configEditor || '').trim();
                if (!content) {
                    this.configValidationState = 'error';
                    this.configValidationMessage = this.configContentRequiredText || window.APP_TRANSLATIONS.configContentRequired;
                    return;
                }

                try {
                    if (this.configType === 'clash') {
                        if (!window.jsyaml || !window.jsyaml.load) {
                            throw new Error(window.APP_TRANSLATIONS.parserUnavailable || 'Parser unavailable. Please refresh and try again.');
                        }
                        window.jsyaml.load(content);
                        this.configValidationState = 'success';
                        this.configValidationMessage =
                            window.APP_TRANSLATIONS.validYamlConfig || 'YAML config is valid';
                    } else if (this.configType === 'surge') {
                        parseSurgeConfigInput(this.configEditor);
                        this.configValidationState = 'success';
                        this.configValidationMessage =
                            window.APP_TRANSLATIONS.validJsonConfig || 'JSON config is valid';
                    } else {
                        JSON.parse(content);
                        this.configValidationState = 'success';
                        this.configValidationMessage =
                            window.APP_TRANSLATIONS.validJsonConfig || 'JSON config is valid';
                    }
                } catch (error) {
                    this.configValidationState = 'error';
                    const prefix = window.APP_TRANSLATIONS.configValidationError || 'Config validation error: ';
                    this.configValidationMessage = `${prefix}${error?.message || ''}`;
                }
            },

            clearBaseConfig() {
                if (confirm(window.APP_TRANSLATIONS.confirmClearConfig)) {
                    this.configEditor = '';
                    localStorage.removeItem('configEditor');
                    this.currentConfigId = '';
                    this.updateConfigIdInUrl(null);
                }
            },

            clearAll() {
                if (this.savingSubscription) return;
                if (confirm(window.APP_TRANSLATIONS.confirmClearAll)) {
                    this.input = '';
                    this.restoreNodeOptions(new URLSearchParams());
                    this.generatedLinks = null;
                    this.shortenedLinks = null;
                    this.showShortLinks = false;
                    this.localSubscriptionStatus = '';
                    this.customShortCode = '';
                    // Also clear from localStorage
                    localStorage.removeItem('customShortCode');
                    localStorage.removeItem('selectNodesChecked');
                    localStorage.removeItem('manualNodesChecked');
                }
            },

            updateConfigIdInUrl(configId) {
                const url = new URL(window.location.href);
                if (configId) {
                    url.searchParams.set('configId', configId);
                } else {
                    url.searchParams.delete('configId');
                }
                window.history.replaceState({}, '', `${url.pathname}${url.search}${url.hash}`);
            },

            async submitForm() {
                if (this.savingSubscription) return;
                this.loading = true;
                this.shortenedLinks = null;
                this.showShortLinks = false;
                this.localSubscriptionStatus = '';
                try {
                    // Construct URLs
                    const params = new URLSearchParams();
                    params.append('config', this.input);
                    params.append('ua', this.customUA);
                    params.append('selectedRules', JSON.stringify(this.selectedRules));
                    this.appendNodeOptions(params);

                    const selectNodes = this.getSelectNodesParam();
                    if (selectNodes) params.append('selectNodes', selectNodes);

                    const manualNodes = this.getManualNodesParam();
                    if (manualNodes) params.append('manualNodes', manualNodes);

                    if (!this.includeAutoSelect) params.append('include_auto_select', 'false');
                    if (this.includePrioritySelect) params.append('include_priority_select', 'true');
                    if (this.enableClashUI) params.append('enable_clash_ui', 'true');
                    if (this.externalController) params.append('external_controller', this.externalController);
                    if (this.externalUiDownloadUrl) params.append('external_ui_download_url', this.externalUiDownloadUrl);
                    if (this.skipCertVerify) params.append('skip_cert_verify', 'true');

                    // Add configId if present in URL
                    const urlParams = new URLSearchParams(window.location.search);
                    const configId = this.currentConfigId || urlParams.get('configId');
                    if (configId) {
                        params.append('configId', configId);
                    }

                    // Residential Proxy Parameters
                    if (this.enableResidential) {
                        params.append('enable_residential', 'true');
                        if (this.residentialFront) params.append('res_front', this.residentialFront);
                        const countries = this.selectedResidentialCountries.join(',');
                        if (countries && countries !== 'ALL') {
                            params.append('res_country', countries);
                        }
                        if (this.residentialCount) {
                            params.append('res_count', String(this.residentialCount));
                        }
                        if (this.residentialMode === 'manual' && this.selectedResidentialIps.length > 0) {
                            params.append('res_ips', this.selectedResidentialIps.join(','));
                        }
                        localStorage.setItem('enableResidential', 'true');
                        localStorage.setItem('residentialFront', this.residentialFront);
                        localStorage.setItem('residentialMode', this.residentialMode);
                        localStorage.setItem('selectedResidentialCountries', JSON.stringify(this.selectedResidentialCountries));
                        localStorage.setItem('residentialCountry', this.residentialCountry);
                        localStorage.setItem('residentialCount', String(this.residentialCount));
                        localStorage.setItem('selectedResidentialIps', JSON.stringify(this.selectedResidentialIps));
                    } else {
                        localStorage.setItem('enableResidential', 'false');
                    }

                    this.generatedLinks = buildLinks(`?${params.toString()}`);

                    // Scroll to results
                    setTimeout(() => {
                        const resultsDiv = this.$refs.subscriptionResults;
                        if (resultsDiv) {
                            resultsDiv.scrollIntoView({ behavior: 'smooth' });
                        }
                    }, 100);

                } catch (error) {
                    console.error('Error generating links:', error);
                    alert(window.APP_TRANSLATIONS.errorGeneratingLinks);
                } finally {
                    this.loading = false;
                }
            },

            refreshLocalSubscriptions() {
                try {
                    this.savedSubscriptionKeys = localSubscriptions.listKeys();
                    this.localSubscriptionListError = '';
                } catch {
                    this.localSubscriptionListError = window.APP_TRANSLATIONS.localSubscriptionListFailed;
                }
            },

            loadLocalSubscription(key) {
                if (this.savingSubscription) return;
                try {
                    const record = localSubscriptions.read(key);
                    const params = new URLSearchParams(record?.queryString);
                    const input = params.get('config');
                    if (input === null) {
                        this.refreshLocalSubscriptions();
                        this.localSubscriptionListError = window.APP_TRANSLATIONS.loadLocalSubscriptionFailed;
                        return;
                    }

                    clearTimeout(this.parseDebounceTimer);
                    this.restoredSubscriptionInput = input;
                    this.restoreNodeOptions(params);
                    this.input = input;
                    this.loadNodes();
                    this.customShortCode = key;
                    this.generatedLinks = buildLinks(record.queryString);
                    this.shortenedLinks = record.shortLinkReady ? buildLinks('', key) : null;
                    this.showShortLinks = record.shortLinkReady;
                    this.localSubscriptionStatus = record.shortLinkReady
                        ? ''
                        : window.APP_TRANSLATIONS.localSubscriptionShortLinkPending;
                    this.localSubscriptionListError = '';
                } catch {
                    this.localSubscriptionListError = window.APP_TRANSLATIONS.loadLocalSubscriptionFailed;
                }
            },

            removeLocalSubscription(key) {
                if (this.savingSubscription || !confirm(window.APP_TRANSLATIONS.confirmRemoveLocalSubscription.replace('{key}', key))) return;
                try {
                    localSubscriptions.remove(key);
                    this.refreshLocalSubscriptions();
                    if (this.customShortCode.trim() === key) this.localSubscriptionStatus = '';
                } catch {
                    this.localSubscriptionListError = window.APP_TRANSLATIONS.removeLocalSubscriptionFailed;
                }
            },

            async saveLocalSubscription() {
                if (!this.generatedLinks || this.savingSubscription) return;
                const messages = window.APP_TRANSLATIONS;
                const longLink = this.generatedLinks.xray;
                const { search: queryString, searchParams } = new URL(longLink);
                const nodeOptions = new URLSearchParams();
                this.appendNodeOptions(nodeOptions);
                const nodeOptionsChanged = ['filter_notices', 'compact_names', 'notice_keywords']
                    .some(key => searchParams.get(key) !== nodeOptions.get(key));
                if (searchParams.get('config') !== this.input || nodeOptionsChanged) {
                    this.localSubscriptionStatus = messages.staleLocalSubscriptionInput;
                    return;
                }
                let key = this.customShortCode.trim();
                if (key && !localSubscriptions.isValidKey(key)) {
                    this.localSubscriptionStatus = messages.invalidLocalSubscriptionKey;
                    return;
                }

                this.savingSubscription = true;
                this.localSubscriptionStatus = '';
                let failureMessage = messages.saveLocalSubscriptionFailed;
                try {
                    key ||= localSubscriptions.createKey();
                    const previous = localSubscriptions.read(key);
                    const hasSameContent = previous?.queryString === queryString;
                    if (previous && !hasSameContent &&
                        !confirm(messages.confirmOverwriteLocalSubscription.replace('{key}', key))) return;

                    this.customShortCode = key;
                    if (!hasSameContent) {
                        localSubscriptions.save(key, { queryString, shortLinkReady: false });
                    }
                    this.refreshLocalSubscriptions();

                    this.shortenedLinks = null;
                    this.showShortLinks = false;
                    failureMessage = messages.localSubscriptionShortLinkFailed;
                    const params = new URLSearchParams({ url: longLink, shortCode: key });
                    const response = await fetch(`/shorten-v2?${params}`, { cache: 'no-store' });
                    if (!response.ok || (await response.text()) !== key) {
                        throw new Error('Short link creation failed');
                    }
                    this.shortenedLinks = buildLinks('', key);
                    this.showShortLinks = true;
                    failureMessage = messages.localSubscriptionStatusFailed;
                    if (!localSubscriptions.markShortLinkReady(key, queryString)) {
                        throw new Error('Local subscription changed during save');
                    }
                    this.localSubscriptionStatus = messages.localSubscriptionSaved;
                } catch {
                    this.localSubscriptionStatus = failureMessage;
                } finally {
                    this.savingSubscription = false;
                }
            },

            // Handle input change with debounce
            handleInputChange(val) {
                // Clear previous timer
                if (this.parseDebounceTimer) {
                    clearTimeout(this.parseDebounceTimer);
                }

                // If input is empty, don't try to parse
                if (!val || !val.trim()) {
                    return;
                }

                // Debounce for 500ms
                this.parseDebounceTimer = setTimeout(() => {
                    this.tryParseSubscriptionUrl(val.trim());
                }, 500);
            },

            // Check if input looks like a subscription URL
            isSubscriptionUrl(text) {
                // Check if it's a single line URL (not multiple lines)
                if (text.includes('\n')) {
                    return false;
                }

                try {
                    const url = new URL(text);
                    // Check if it matches our short link pattern: /[bcxs]/[code]
                    const pathMatch = url.pathname.match(/^\/([bcxs])\/([a-zA-Z0-9_-]+)$/);
                    if (pathMatch) {
                        return true;
                    }

                    // Check if it's a full subscription URL with query params
                    const fullMatch = url.pathname.match(/^\/(singbox|clash|xray|surge)$/);
                    if (fullMatch && url.search) {
                        return true;
                    }

                    return false;
                } catch {
                    return false;
                }
            },

            // Try to parse subscription URL
            async tryParseSubscriptionUrl(text) {
                if (!this.isSubscriptionUrl(text)) {
                    return;
                }

                this.parsingUrl = true;
                try {
                    let urlToParse;

                    try {
                        urlToParse = new URL(text);
                    } catch {
                        return;
                    }

                    // Check if it's a short link
                    const shortMatch = urlToParse.pathname.match(/^\/([bcxs])\/([a-zA-Z0-9_-]+)$/);

                    if (shortMatch) {
                        // It's a short link, resolve it first
                        const response = await fetch(`/resolve?url=${encodeURIComponent(text)}`);
                        if (!response.ok) {
                            console.warn('Failed to resolve short URL');
                            return;
                        }

                        const data = await response.json();
                        if (!data.originalUrl) {
                            console.warn('No original URL returned');
                            return;
                        }

                        urlToParse = new URL(data.originalUrl);
                    }

                    // Now parse the full URL and populate form
                    if (this.input.trim() !== text || this.restoredSubscriptionInput === this.input) return;
                    this.populateFormFromUrl(urlToParse);

                    // Show a success message
                    const message = window.APP_TRANSLATIONS?.urlParsedSuccess || '已成功解析订阅链接配置';
                    console.log(message);

                } catch (error) {
                    console.error('Error parsing subscription URL:', error);
                } finally {
                    this.parsingUrl = false;
                }
            },

            // Populate form fields from parsed URL
            populateFormFromUrl(url) {
                const params = new URLSearchParams(url.search);

                // Extract config (the original subscription URLs)
                const config = params.get('config');
                if (config) {
                    this.restoredSubscriptionInput = config;
                    this.input = config;
                }

                // Extract selectedRules
                const selectedRules = params.get('selectedRules');
                if (selectedRules) {
                    try {
                        const parsed = JSON.parse(selectedRules);
                        if (Array.isArray(parsed)) {
                            this.selectedRules = parsed;
                            this.selectedPredefinedRule = 'custom';
                        }
                    } catch (e) {
                        console.warn('Failed to parse selectedRules:', e);
                    }
                }

                this.restoreNodeOptions(params);
                if (this.checkedNodes.length) this.autoNodesOpen = true;
                if (this.checkedManualNodes.length) this.manualNodesOpen = true;
                this.loadNodes();

                // Extract other parameters
                this.includeAutoSelect = params.get('include_auto_select') !== 'false';
                this.enableClashUI = params.get('enable_clash_ui') === 'true';

                const externalController = params.get('external_controller');
                if (externalController) {
                    this.externalController = externalController;
                }

                const externalUiDownloadUrl = params.get('external_ui_download_url');
                if (externalUiDownloadUrl) {
                    this.externalUiDownloadUrl = externalUiDownloadUrl;
                }

                this.skipCertVerify = params.get('skip_cert_verify') === 'true';

                const ua = params.get('ua');
                if (ua) {
                    this.customUA = ua;
                }

                const configId = params.get('configId');
                if (configId) {
                    this.currentConfigId = configId;
                    this.updateConfigIdInUrl(configId);
                }

                // Expand advanced options if any advanced settings are present
                if (selectedRules || this.enableClashUI ||
                    externalController || externalUiDownloadUrl || ua || configId) {
                    this.showAdvanced = true;
                }
            }
        }
    }
};
