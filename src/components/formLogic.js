export const formLogicFn = (localSubscriptions) => {
    const linkFormats = { xray: 'x', singbox: 'b', clash: 'c', surge: 's' };
    const buildShortLinks = key => Object.fromEntries(
        Object.entries(linkFormats).map(([format, prefix]) => [format, `${window.location.origin}/${prefix}/${key}`])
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
            editorExpanded: false,
            settingsOpen: false,
            settingsPanel: 'nodes',
            nodeGroup: 'checkedNodes',
            revealedFormat: null,
            copiedFormat: null,
            copyTimer: null,
            copyFeedback: '',
            editorFeedback: '',
            expandingSubscription: false,
            get hasSubscriptionUrl() {
                return /^\s*https?:\/\//im.test(this.input);
            },
            isBase64Subscription(text) {
                const compact = typeof text === 'string' ? text.trim().replace(/\s+/g, '') : '';
                if (compact.length < 16 || compact.length % 4 === 1 ||
                    !/^[A-Za-z0-9+/]+={0,2}$/.test(compact)) {
                    return false;
                }
                try {
                    const decoded = atob(compact.padEnd(Math.ceil(compact.length / 4) * 4, '='));
                    return /(?:ss|ssr|vmess|vless|trojan|hysteria|hysteria2|hy2|tuic|anytls|socks|socks5):\/\//i.test(decoded);
                } catch {
                    return false;
                }
            },
            get hasExpandableSource() {
                return this.hasSubscriptionUrl || this.isBase64Subscription(this.input);
            },
            get sourceLineCount() {
                return this.input.split('\n').filter(line => line.trim()).length;
            },
            get filteredSavedSubscriptionKeys() {
                const query = this.localSubscriptionQuery.trim().toLocaleLowerCase();
                if (!query) return this.savedSubscriptionKeys;
                return this.savedSubscriptionKeys.filter(key => key.toLocaleLowerCase().includes(query));
            },
            selectedRules: [],
            selectedPredefinedRule: 'compact',
            rejectQuic: false,
            includeAutoSelect: false,
            includeManualSelect: true,
            includePrioritySelect: true,
            enableClashUI: false,
            externalController: '',
            externalUiDownloadUrl: '',
            skipCertVerify: false,
            configType: 'singbox',
            configEditor: '',
            savingConfig: false,
            currentConfigId: '',
            configContentRequiredText: '',
            configSaveFailedText: '',
            configValidationState: '',
            configValidationMessage: '',
            customUA: '',
            shortLinks: null,
            savingSubscription: false,
            pendingOverwriteKey: '',
            pendingForceKey: '',
            pendingShortLink: null,
            savedSubscriptionKeys: [],
            localSubscriptionQuery: '',
            localSubscriptionStatus: '',
            conversionError: '',
            localSubscriptionListError: '',
            restoredSubscriptionInput: null,
            customShortCode: '',
            parsingUrl: false,
            parseDebounceTimer: null,
            nodesStatus: 'idle',
            nodes: [],
            nodeLabels: {},
            nodesQuery: '',
            pendingNodeSelection: null,
            filterNotices: true,
            compactNames: true,
            checkedNodes: [],
            checkedManualNodes: [],
            priorityNodes: null,
            get checkedPriorityNodes() {
                return this.priorityNodes ?? this.nodes;
            },
            set checkedPriorityNodes(nodes) {
                this.priorityNodes = nodes.length > 0 && nodes.length === this.nodes.length ? null : nodes;
            },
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
                    this.configContentRequiredText = window.APP_TRANSLATIONS.configContentRequired;
                    this.configSaveFailedText = window.APP_TRANSLATIONS.configSaveFailed;
                }

                // Load saved data
                this.input = localStorage.getItem('inputTextarea') || '';
                this.rejectQuic = localStorage.getItem('rejectQuic') === 'true';
                this.includeAutoSelect = localStorage.getItem('includeAutoSelect') === 'true';
                this.includeManualSelect = localStorage.getItem('includeManualSelect') !== 'false';
                this.includePrioritySelect = localStorage.getItem('includePrioritySelect') !== 'false';
                this.priorityNodes = this.readPriorityNodes(localStorage.getItem('priorityNodesChecked'));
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

                this.applyPredefinedRule();

                // Watchers to save state
                this.$watch('input', val => {
                    localStorage.setItem('inputTextarea', val);
                    this.editorFeedback = '';
                    if (this.restoredSubscriptionInput !== val) {
                        this.invalidateResults();
                        this.restoredSubscriptionInput = null;
                        this.pendingNodeSelection = null;
                        this.handleInputChange(val);
                    }
                    this.loadNodes();
                });
                this.$watch('filterNotices', () => this.loadNodes());
                this.$watch('compactNames', () => this.loadNodes());
                this.$watch('rejectQuic', val => localStorage.setItem('rejectQuic', val));
                this.$watch('includeAutoSelect', val => localStorage.setItem('includeAutoSelect', val));
                this.$watch('includeManualSelect', val => localStorage.setItem('includeManualSelect', val));
                this.$watch('includePrioritySelect', val => localStorage.setItem('includePrioritySelect', val));
                this.$watch('enableClashUI', val => localStorage.setItem('enableClashUI', val));
                this.$watch('externalController', val => localStorage.setItem('externalController', val));
                this.$watch('externalUiDownloadUrl', val => localStorage.setItem('externalUiDownloadUrl', val));
                this.$watch('skipCertVerify', val => localStorage.setItem('skipCertVerify', val));
                this.$watch('customUA', val => {
                    localStorage.setItem('userAgent', val);
                    this.loadNodes();
                });
                this.$watch('configEditor', val => {
                    localStorage.setItem('configEditor', val);
                    this.resetConfigValidation();
                });
                this.$watch('configType', val => {
                    localStorage.setItem('configType', val);
                    this.resetConfigValidation();
                });
                this.$watch('customShortCode', val => localStorage.setItem('customShortCode', val));
                this.$watch('priorityNodes', val => localStorage.setItem('priorityNodesChecked', JSON.stringify(val)), { deep: true });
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

            toggleEditorSize() {
                this.$refs.inputTextarea.style.removeProperty('height');
                this.editorExpanded = !this.editorExpanded;
            },

            openSettings() {
                this.$refs.settingsDialog.showModal();
                this.settingsOpen = true;
                this.selectSettingsPanel(this.settingsPanel);
            },

            selectSettingsPanel(panel) {
                this.settingsPanel = panel;
                this.$refs.settingsContent.scrollTop = 0;
                if (panel === 'residential' && this.enableResidential) this.loadResidentialChoices();
            },

            invalidateResults() {
                this.shortLinks = null;
                this.localSubscriptionStatus = '';
                this.conversionError = '';
                this.revealedFormat = null;
                this.copiedFormat = null;
                this.copyFeedback = '';
            },

            async pasteInput() {
                try {
                    const text = await navigator.clipboard.readText();
                    if (text && !this.savingSubscription) this.input = text;
                    this.editorFeedback = '';
                } catch {
                    this.editorFeedback = window.APP_TRANSLATIONS.pasteFallback;
                }
                this.$refs.inputTextarea.focus();
            },

            async expandSubscription() {
                if (this.savingSubscription || this.expandingSubscription || !this.hasExpandableSource) return;
                const input = this.input;
                const messages = window.APP_TRANSLATIONS;
                clearTimeout(this.parseDebounceTimer);
                this.expandingSubscription = true;
                this.editorFeedback = '';
                try {
                    const body = new URLSearchParams({ config: input });
                    if (this.customUA) body.set('ua', this.customUA);
                    const response = await fetch('/expand-subscription', { method: 'POST', body });
                    if (this.input !== input) return;
                    if (response.status === 422) {
                        this.editorFeedback = messages.subscriptionExpandEmpty;
                        return;
                    }
                    if (response.status === 403) {
                        this.editorFeedback = messages.subscriptionExpandRestricted;
                        return;
                    }
                    if (!response.ok) throw new Error('Unable to expand subscription');
                    const links = (await response.text()).trim();
                    if (this.input !== input) return;
                    if (!links) throw new Error('Missing node links');
                    this.input = links;
                    await this.$nextTick();
                    if (this.input === links) {
                        this.editorFeedback = messages.subscriptionExpanded.replace('{count}', links.split('\n').length);
                        this.$refs.inputTextarea.focus();
                    }
                } catch {
                    if (this.input === input) this.editorFeedback = messages.subscriptionExpandFailed;
                } finally {
                    this.expandingSubscription = false;
                }
            },

            shortLinkPath(format) {
                const link = this.shortLinks?.[format];
                return link ? new URL(link).pathname : '';
            },

            async copyLink(format) {
                const link = this.shortLinks?.[format];
                if (!link) return;
                clearTimeout(this.copyTimer);
                this.copyFeedback = '';
                try {
                    await navigator.clipboard.writeText(link);
                    if (this.shortLinks?.[format] !== link) return;
                    this.copiedFormat = format;
                    this.copyFeedback = window.APP_TRANSLATIONS.copied;
                    this.copyTimer = setTimeout(() => this.copiedFormat = null, 1800);
                } catch {
                    if (this.shortLinks?.[format] !== link) return;
                    this.copiedFormat = null;
                    this.revealedFormat = format;
                    this.copyFeedback = window.APP_TRANSLATIONS.copyFallback;
                    this.$nextTick(() => {
                        const field = this.$root.querySelector('#link-' + format);
                        field.focus();
                        field.select();
                    });
                }
            },

            // Fetch the node list parsed from the input source (debounced)
            loadNodes() {
                const val = (this.input || '').trim();
                clearTimeout(this.nodesTimer);
                if (!val) {
                    this.nodesStatus = 'idle';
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
                this.nodesStatus = 'loading';
                this.nodesTimer = setTimeout(async () => {
                    try {
                        const response = await fetch('/nodes', { method: 'POST', body: new URLSearchParams(query) });
                        if (!response.ok) throw new Error('Unable to load node preview');
                        const data = await response.json();
                        if (query !== this.nodesQuery) return;
                        if (data.error) throw new Error(data.error);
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
                        if (this.priorityNodes !== null && nodes.length) {
                            this.priorityNodes = this.matchCheckedNodes(nodes, this.priorityNodes) ?? [];
                        }
                        this.nodesStatus = 'ready';
                    } catch {
                        if (query === this.nodesQuery) this.nodesStatus = 'error';
                    }
                }, 800);
            },

            appendNodeOptions(params) {
                if (this.filterNotices) params.set('filter_notices', 'true');
                if (this.compactNames) params.set('compact_names', 'true');
            },

            readPriorityNodes(raw) {
                try {
                    const nodes = JSON.parse(raw);
                    return Array.isArray(nodes) ? nodes.filter(name => typeof name === 'string') : null;
                } catch {
                    return null;
                }
            },

            restoreNodeOptions(params) {
                this.filterNotices = params.get('filter_notices') === 'true';
                this.compactNames = params.get('compact_names') === 'true';
                const auto = (params.get('selectNodes') || params.get('autoSelectNodes') || '').split(',').filter(Boolean);
                const manual = (params.get('manualNodes') || params.get('manualSelectNodes') ||
                    params.get('selectManualNodes') || '').split(',').filter(Boolean);
                this.pendingNodeSelection = { auto, manual };
                this.checkedNodes = auto;
                this.checkedManualNodes = manual;
                this.includeManualSelect = params.get('include_manual_select') !== 'false';
                this.includePrioritySelect = params.get('include_priority_select') === 'true';
                this.priorityNodes = params.has('priorityNodes')
                    ? this.readPriorityNodes(params.get('priorityNodes'))
                    : this.includePrioritySelect && manual.length ? manual : null;
            },

            nodeLabel(name) {
                return Object.hasOwn(this.nodeLabels, name) ? this.nodeLabels[name] : name;
            },

            appendPriorityNodeOptions(params) {
                if (this.includePrioritySelect) {
                    params.set('include_priority_select', 'true');
                    params.set('priorityNodes', JSON.stringify(this.priorityNodes && [...this.priorityNodes].sort()));
                }
            },

            loadResidentialChoices() {
                if (this.residentialMode === 'manual' && !this.residentialNodesFetched && !this.loadingResidentialNodes) {
                    return this.fetchResidentialNodes();
                }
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
                if (this.pendingNodeSelection) return this.pendingNodeSelection.auto.join(',');
                if (!this.nodes.length) return '';
                if (this.checkedNodes.length >= this.nodes.length) return '';
                return this.checkedNodes.join(',');
            },

            // Serialize the checked manual nodes for the manualNodes query param.
            // Empty result (all checked / no nodes) means "all nodes" on the backend.
            getManualNodesParam() {
                if (this.pendingNodeSelection) return this.pendingNodeSelection.manual.join(',');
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
                    this.invalidateResults();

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
                    this.invalidateResults();
                }
            },

            clearAll() {
                if (this.savingSubscription) return;
                if (confirm(window.APP_TRANSLATIONS.confirmClearAll)) {
                    this.input = '';
                    this.restoreNodeOptions(new URLSearchParams({
                        filter_notices: String(this.filterNotices),
                        compact_names: String(this.compactNames),
                        include_manual_select: String(this.includeManualSelect),
                        include_priority_select: String(this.includePrioritySelect)
                    }));
                    this.invalidateResults();
                    this.customShortCode = '';
                    this.pendingShortLink = null;
                    this.$refs?.inputTextarea?.focus();
                    // Also clear from localStorage
                    localStorage.removeItem('customShortCode');
                    localStorage.removeItem('selectNodesChecked');
                    localStorage.removeItem('manualNodesChecked');
                    localStorage.removeItem('priorityNodesChecked');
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

            buildSubscriptionQuery() {
                const params = new URLSearchParams();
                params.append('config', this.input);
                params.append('ua', this.customUA);
                params.append('selectedRules', JSON.stringify(this.selectedRules));
                if (this.rejectQuic) params.append('reject_quic', 'true');
                this.appendNodeOptions(params);

                const selectNodes = this.getSelectNodesParam();
                if (selectNodes) params.append('selectNodes', selectNodes);

                const manualNodes = this.getManualNodesParam();
                if (manualNodes) params.append('manualNodes', manualNodes);

                params.append('include_auto_select', String(this.includeAutoSelect));
                params.append('include_manual_select', String(this.includeManualSelect));
                this.appendPriorityNodeOptions(params);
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

                return '?' + params.toString();
            },

            async submitForm() {
                if (this.savingSubscription || this.savingConfig || this.expandingSubscription || !this.input.trim()) return;
                const messages = window.APP_TRANSLATIONS;
                this.conversionError = '';
                const customCode = this.customShortCode.trim();
                if (customCode && !localSubscriptions.isValidKey(customCode)) {
                    this.conversionError = messages.invalidLocalSubscriptionKey;
                    this.$refs?.shortCode?.focus();
                    return;
                }

                this.savingSubscription = true;
                this.localSubscriptionStatus = '';
                try {
                    clearTimeout(this.parseDebounceTimer);
                    if (this.restoredSubscriptionInput !== this.input && this.isSubscriptionUrl(this.input.trim())) {
                        await this.tryParseSubscriptionUrl(this.input.trim());
                    }
                    const queryString = this.buildSubscriptionQuery();
                    const retry = this.pendingShortLink;
                    const key = customCode || (retry?.queryString === queryString ? retry.key : localSubscriptions.createKey());
                    const previous = localSubscriptions.read(key);
                    const needsConfirmation = previous && (previous.shortLinkReady || previous.queryString !== queryString);
                    if (needsConfirmation && !await this.confirmOverwrite(key)) return;
                    if (localSubscriptions.read(key)?.queryString !== previous?.queryString) {
                        this.conversionError = messages.shortCodeConflict;
                        return;
                    }
                    await this.createSubscriptionLink(key, queryString, previous, !customCode);
                } catch {
                    this.conversionError = messages.saveLocalSubscriptionFailed;
                } finally {
                    this.savingSubscription = false;
                }
            },

            async confirmOverwrite(key) {
                this.pendingOverwriteKey = key;
                await this.$nextTick();
                const dialog = this.$refs.overwriteDialog;
                dialog.returnValue = '';
                const accepted = new Promise(resolve => {
                    dialog.addEventListener('close', () => resolve(dialog.returnValue === 'overwrite'), { once: true });
                });
                dialog.showModal();
                try {
                    return await accepted;
                } finally {
                    this.pendingOverwriteKey = '';
                }
            },

            async confirmForceOverwrite(key) {
                this.pendingForceKey = key;
                await this.$nextTick();
                const dialog = this.$refs.forceOverwriteDialog;
                dialog.returnValue = '';
                const accepted = new Promise(resolve => {
                    dialog.addEventListener('close', () => resolve(dialog.returnValue === 'force'), { once: true });
                });
                dialog.showModal();
                try {
                    return await accepted;
                } finally {
                    this.pendingForceKey = '';
                }
            },

            async createSubscriptionLink(key, queryString, previous, automatic, force = false) {
                const messages = window.APP_TRANSLATIONS;
                const record = { queryString, automatic };
                let response;
                try {
                    response = await fetch('/shorten-v2', {
                        method: 'POST',
                        headers: { 'Content-Type': 'application/json' },
                        body: JSON.stringify({
                            shortCode: key,
                            queryString,
                            previousQueryString: previous?.queryString,
                            ...(force ? { force: true } : {})
                        })
                    });
                    if (response.status === 409) {
                        this.pendingShortLink = null;
                        if (!force && await this.confirmForceOverwrite(key)) {
                            this.conversionError = '';
                            await this.createSubscriptionLink(key, queryString, previous, automatic, true);
                            return;
                        }
                        this.conversionError = messages.shortCodeConflict;
                        return;
                    }
                    if (!response.ok || await response.text() !== key) throw new Error('Short link creation failed');
                } catch {
                    this.conversionError = messages.localSubscriptionShortLinkFailed;
                    if (!previous && !localSubscriptions.read(key)) {
                        localSubscriptions.save(key, { ...record, shortLinkReady: false });
                        this.refreshLocalSubscriptions();
                    }
                    if (automatic) this.pendingShortLink = { key, queryString };
                    return;
                }

                this.pendingShortLink = null;
                this.shortLinks = buildShortLinks(key);
                this.revealedFormat = null;
                this.copiedFormat = null;
                try {
                    const current = localSubscriptions.read(key);
                    if (current?.queryString !== previous?.queryString && current?.queryString !== queryString) {
                        throw new Error('Local subscription changed during save');
                    }
                    localSubscriptions.save(key, { ...record, shortLinkReady: true });
                    this.refreshLocalSubscriptions();
                    this.localSubscriptionStatus = messages.localSubscriptionSaved;
                } catch {
                    this.localSubscriptionStatus = messages.localSubscriptionStatusFailed;
                }
                this.$nextTick(() => {
                    const results = this.$refs.subscriptionResults;
                    results.focus({ preventScroll: true });
                    results.scrollIntoView({ block: 'center' });
                });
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
                    this.invalidateResults();
                    this.populateFormFromUrl({ search: record.queryString });
                    this.customShortCode = record.automatic ? '' : key;
                    this.pendingShortLink = record.automatic && !record.shortLinkReady
                        ? { key, queryString: record.queryString } : null;
                    this.shortLinks = record.shortLinkReady ? buildShortLinks(key) : null;
                    this.localSubscriptionStatus = record.shortLinkReady
                        ? ''
                        : window.APP_TRANSLATIONS.localSubscriptionShortLinkPending;
                    this.localSubscriptionListError = '';
                    return true;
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
                    if (url.origin !== window.location.origin) return false;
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
                if (this.expandingSubscription || !this.isSubscriptionUrl(text)) {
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
                    if (this.expandingSubscription || this.input.trim() !== text || this.restoredSubscriptionInput === this.input) return;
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
                const presets = window.PREDEFINED_RULE_SETS || {};
                const selectedRules = params.get('selectedRules');
                if (Object.hasOwn(presets, selectedRules)) {
                    this.selectedPredefinedRule = selectedRules;
                    this.applyPredefinedRule();
                } else {
                    let rules;
                    try { rules = JSON.parse(selectedRules); } catch { /* Use the default preset. */ }
                    this.selectedRules = Array.isArray(rules) ? rules : (presets.compact || []);
                    this.selectedPredefinedRule = Object.keys(presets).find(key =>
                        JSON.stringify(presets[key]) === JSON.stringify(this.selectedRules)
                    ) || 'custom';
                }

                this.restoreNodeOptions(params);
                this.loadNodes();

                // Extract other parameters
                this.rejectQuic = params.get('reject_quic') === 'true';
                this.includeAutoSelect = params.get('include_auto_select') !== 'false';
                this.enableClashUI = params.get('enable_clash_ui') === 'true';

                this.externalController = params.get('external_controller') || '';
                this.externalUiDownloadUrl = params.get('external_ui_download_url') || '';
                this.skipCertVerify = params.get('skip_cert_verify') === 'true';
                this.customUA = params.get('ua') || '';

                const configId = params.get('configId') || '';
                if (configId !== this.currentConfigId) {
                    this.currentConfigId = configId;
                    this.updateConfigIdInUrl(configId);
                }
                this.enableResidential = (params.get('enable_residential') || params.get('residential')) === 'true';
                this.residentialFront = params.get('res_front') || params.get('residential_front') || 'node-select';
                this.selectedResidentialCountries = (params.get('res_country') || params.get('residential_country') || 'ALL').split(',');
                this.residentialCountry = this.selectedResidentialCountries.join(',');
                this.residentialCount = Number(params.get('res_count') || params.get('residential_count')) || 2;
                this.selectedResidentialIps = (params.get('res_ips') || params.get('residential_ips') || '').split(',').filter(Boolean);
                this.residentialMode = this.selectedResidentialIps.length ? 'manual' : 'dynamic';
            }
        }
    }
};
