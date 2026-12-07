import { describe, it, expect, vi } from 'vitest';
import { formLogicFn } from '../src/components/formLogic.js';
import { createLocalSubscriptionStore } from '../src/components/localSubscriptions.js';
import { encodeBase64 } from '../src/utils.js';

describe('formLogic toString fix', () => {
  it('includes parseSurgeConfigInput definition in toString output', () => {
    const fnString = formLogicFn.toString();

    // Verify the function references parseSurgeConfigInput
    expect(fnString).toContain('parseSurgeConfigInput');

    // Verify the arrow function definitions ARE included
    expect(fnString).toMatch(/(?:const|var|let)\s+parseSurgeConfigInput\s*=/);
    expect(fnString).toMatch(/(?:const|var|let)\s+parseSurgeValue\s*=/);
    expect(fnString).toMatch(/(?:const|var|let)\s+convertSurgeIniToJson\s*=/);
  });

  it('does not contain __name calls that break in browser runtime', () => {
    const fnString = formLogicFn.toString();
    // Ensure no function declarations that esbuild would inject __name() for
    expect(fnString).not.toMatch(/^\s*function\s+parseSurgeValue\b/m);
    expect(fnString).not.toMatch(/^\s*function\s+convertSurgeIniToJson\b/m);
    expect(fnString).not.toMatch(/^\s*function\s+parseSurgeConfigInput\b/m);
  });

  it('formData() returns a valid Alpine data object', () => {
    // Simulate browser global environment using Function constructor
    const fakeWindow = { APP_TRANSLATIONS: {}, PREDEFINED_RULE_SETS: {} };
    const fn = new Function('window', '(' + formLogicFn.toString() + ')(); return window;');
    const result = fn(fakeWindow);
    const data = result.formData();
    expect(typeof data.submitForm).toBe('function');
    expect(data.sourceLineCount).toBe(0);
    data.input = 'first source\n\nsecond source\n  ';
    expect(data.sourceLineCount).toBe(2);
    expect(data.filterNotices).toBe(true);
    expect(data.compactNames).toBe(true);
    expect(data.includeAutoSelect).toBe(false);
    expect(data.includeManualSelect).toBe(true);
    expect(data.enableResidential).toBe(false);
    expect(data.includePrioritySelect).toBe(true);
    data.savedSubscriptionKeys = ['OpenWrt', 'Home-Auto', 'openwrt-backup'];
    data.localSubscriptionQuery = 'OPEN';
    expect(data.filteredSavedSubscriptionKeys).toEqual(['OpenWrt', 'openwrt-backup']);
    data.localSubscriptionQuery = '';
    expect(data.filteredSavedSubscriptionKeys).toEqual(['OpenWrt', 'Home-Auto', 'openwrt-backup']);
  });
});

describe('local subscriptions', () => {
  it('replaces a subscription URL with node links and preserves edits made during a request', async () => {
    const original = 'https://example.test/c/openwrt';
    const links = 'ss://sample-one\nvless://sample-two';
    const messages = {
      subscriptionExpanded: 'loaded {count}',
      subscriptionExpandEmpty: 'no links',
      subscriptionExpandRestricted: 'network restricted'
    };
    const fakeWindow = { location: { origin: 'https://example.test' }, APP_TRANSLATIONS: messages };
    let completeRequest;
    const fetchLinks = vi.fn()
      .mockResolvedValueOnce(new Response('No links', { status: 422 }))
      .mockResolvedValueOnce(new Response(links))
      .mockImplementationOnce(() => new Promise(resolve => { completeRequest = resolve; }));
    const createForm = new Function('window', 'fetch', `
      (${formLogicFn.toString()})();
      return window.formData();
    `);
    const form = createForm(fakeWindow, fetchLinks);
    form.$nextTick = () => Promise.resolve();
    form.$refs = { inputTextarea: { focus: vi.fn() } };
    form.input = original;
    form.customUA = 'test-agent';

    await form.expandSubscription();
    expect(form.input).toBe(original);
    expect(form.editorFeedback).toBe(messages.subscriptionExpandEmpty);
    await form.expandSubscription();
    const [endpoint, request] = fetchLinks.mock.calls[1];
    expect(endpoint).toBe('/expand-subscription');
    expect(request.method).toBe('POST');
    expect(Object.fromEntries(request.body)).toEqual({ config: original, ua: 'test-agent' });
    expect(form.input).toBe(links);
    expect(form.editorFeedback).toBe('loaded 2');
    expect(form.$refs.inputTextarea.focus).toHaveBeenCalledOnce();

    form.input = original;
    const pending = form.expandSubscription();
    form.input = 'new input';
    completeRequest(new Response(links));
    await pending;
    expect(form.input).toBe('new input');
    expect(form.expandingSubscription).toBe(false);
  });

  it('explains when a subscription rejects the Worker network', async () => {
    const fakeWindow = {
      location: { origin: 'https://example.test' },
      APP_TRANSLATIONS: {
        subscriptionExpandRestricted: 'network restricted'
      }
    };
    const fetchLinks = vi.fn().mockResolvedValue(new Response('restricted', { status: 403 }));
    const createForm = new Function('window', 'fetch', `
      (${formLogicFn.toString()})();
      return window.formData();
    `);
    const form = createForm(fakeWindow, fetchLinks);
    form.input = 'https://example.test/subscription';

    await form.expandSubscription();

    expect(form.input).toBe('https://example.test/subscription');
    expect(form.editorFeedback).toBe('network restricted');
    expect(form.expandingSubscription).toBe(false);
  });

  it('expands a Base64 subscription into individual node links', async () => {
    const links = 'ss://sample-one\nvless://sample-two';
    const base64 = encodeBase64(links);
    const messages = {
      subscriptionExpanded: 'loaded {count}',
      subscriptionExpandEmpty: 'no links',
      subscriptionExpandRestricted: 'network restricted'
    };
    const fakeWindow = { location: { origin: 'https://example.test' }, APP_TRANSLATIONS: messages };
    const fetchLinks = vi.fn().mockResolvedValue(new Response(links));
    const createForm = new Function('window', 'fetch', `
      (${formLogicFn.toString()})();
      return window.formData();
    `);
    const form = createForm(fakeWindow, fetchLinks);
    form.$nextTick = () => Promise.resolve();
    form.$refs = { inputTextarea: { focus: vi.fn() } };
    form.input = base64;

    expect(form.hasExpandableSource).toBe(true);
    await form.expandSubscription();

    const [endpoint, request] = fetchLinks.mock.calls[0];
    expect(endpoint).toBe('/expand-subscription');
    expect(Object.fromEntries(request.body)).toEqual({ config: base64 });
    expect(form.input).toBe(links);
    expect(form.editorFeedback).toBe('loaded 2');
  });

  it('restores cached choices after node names are trimmed', () => {
    const fakeWindow = { APP_TRANSLATIONS: {}, PREDEFINED_RULE_SETS: {} };
    const storage = {
      getItem: () => JSON.stringify([' HK  Node ', ' Exact Node', 'Missing Node'])
    };
    const createForm = new Function('window', 'localStorage', `
      (${formLogicFn.toString()})();
      return window.formData();
    `);
    const form = createForm(fakeWindow, storage);
    const nodes = ['HK  Node', 'Exact Node', ' Exact Node', 'Other Node'];

    expect(form.getSavedCheckedNodes(nodes, 'manualNodesChecked')).toEqual(['HK  Node', ' Exact Node']);
  });

  it('keeps both original subscriptions after a short-link failure and retries with the same key', async () => {
    const entries = new Map();
    const storage = {
      get length() { return entries.size; },
      key: index => [...entries.keys()][index] ?? null,
      getItem: key => entries.get(key) ?? null,
      setItem: (key, value) => entries.set(key, value),
      removeItem: key => entries.delete(key)
    };
    const messages = {
      localSubscriptionShortLinkFailed: 'short link failed',
      localSubscriptionShortLinkPending: 'short link pending',
      localSubscriptionSaved: 'saved'
    };
    const origin = 'https://example.test';
    const fakeWindow = { location: { origin, search: '' }, APP_TRANSLATIONS: messages };
    const fetchShortLink = vi.fn()
      .mockResolvedValueOnce(new Response('home'))
      .mockResolvedValueOnce(new Response('', { status: 503 }))
      .mockResolvedValueOnce(new Response('work'));
    const createForm = new Function('window', 'localStorage', 'fetch', 'setTimeout', `
      const store = (${createLocalSubscriptionStore.toString()})();
      (${formLogicFn.toString()})(store);
      return window.formData();
    `);
    const openForm = () => {
      const form = createForm(fakeWindow, storage, fetchShortLink, () => {});
      form.$nextTick = callback => callback();
      form.$refs = { subscriptionResults: { focus: vi.fn(), scrollIntoView: vi.fn() } };
      return form;
    };
    const form = openForm();
    const home = 'first node\nsecond node';
    const work = 'different subscription + config';

    form.input = home;
    form.nodes = ['Node A', 'Node B, backup'];
    form.includePrioritySelect = true;
    form.checkedPriorityNodes = ['Node B, backup'];
    form.rejectQuic = true;
    form.customShortCode = 'home';
    await form.submitForm();
    const homeQuery = new URLSearchParams(JSON.parse(fetchShortLink.mock.calls[0][1].body).queryString);
    expect(homeQuery.get('include_auto_select')).toBe('false');
    expect(homeQuery.get('include_manual_select')).toBe('true');
    expect(homeQuery.has('enable_residential')).toBe(false);
    expect(homeQuery.get('reject_quic')).toBe('true');
    expect(homeQuery.get('filter_notices')).toBe('true');
    expect(homeQuery.get('compact_names')).toBe('true');
    expect(homeQuery.has('notice_keywords')).toBe(false);
    expect(JSON.parse(homeQuery.get('priorityNodes'))).toEqual(['Node B, backup']);
    expect(form.shortLinks.clash).toBe(origin + '/c/home');
    expect(form.$refs.subscriptionResults.scrollIntoView).toHaveBeenCalledOnce();
    expect(form.$refs.subscriptionResults.scrollIntoView).toHaveBeenCalledWith({ block: 'center' });

    form.input = work;
    form.includeAutoSelect = true;
    form.includeManualSelect = false;
    form.filterNotices = false;
    form.compactNames = false;
    form.includePrioritySelect = false;
    form.rejectQuic = false;
    form.customShortCode = 'work';
    form.invalidateResults();
    await form.submitForm();
    expect(form.conversionError).toBe(messages.localSubscriptionShortLinkFailed);
    expect(form.shortLinks).toBeNull();

    const reloaded = openForm();
    reloaded.refreshLocalSubscriptions();
    expect(reloaded.savedSubscriptionKeys).toEqual(['home', 'work']);
    reloaded.loadLocalSubscription('home');
    expect(reloaded.input).toBe(home);
    expect(reloaded.includeAutoSelect).toBe(false);
    expect(reloaded.includeManualSelect).toBe(true);
    expect(reloaded.filterNotices).toBe(true);
    expect(reloaded.compactNames).toBe(true);
    expect(reloaded.includePrioritySelect).toBe(true);
    expect(reloaded.rejectQuic).toBe(true);
    expect(reloaded.checkedPriorityNodes).toEqual(['Node B, backup']);
    expect(reloaded.shortLinks.surge).toBe(origin + '/s/home');
    reloaded.loadLocalSubscription('work');
    expect(reloaded.input).toBe(work);
    expect(reloaded.includeAutoSelect).toBe(true);
    expect(reloaded.includeManualSelect).toBe(false);
    expect(reloaded.filterNotices).toBe(false);
    expect(reloaded.compactNames).toBe(false);
    expect(reloaded.includePrioritySelect).toBe(false);
    expect(reloaded.rejectQuic).toBe(false);
    expect(reloaded.localSubscriptionStatus).toBe(messages.localSubscriptionShortLinkPending);
    expect(fetchShortLink).toHaveBeenCalledTimes(2);
    await reloaded.submitForm();
    expect(reloaded.shortLinks.surge).toBe(origin + '/s/work');
    expect(reloaded.localSubscriptionStatus).toBe(messages.localSubscriptionSaved);
    expect(fetchShortLink).toHaveBeenCalledTimes(3);
    const [route, request] = fetchShortLink.mock.calls[2];
    expect(route).toBe('/shorten-v2');
    expect(request.method).toBe('POST');
    const retry = JSON.parse(request.body);
    expect(retry.shortCode).toBe('work');
    expect(new URLSearchParams(retry.queryString).get('config')).toBe(work);
    expect(new URLSearchParams(retry.queryString).has('reject_quic')).toBe(false);
    expect(new URLSearchParams(retry.queryString).has('compact_names')).toBe(false);

    reloaded.input = 'changed source';
    reloaded.confirmOverwrite = vi.fn().mockResolvedValueOnce(false).mockResolvedValueOnce(true);
    await reloaded.submitForm();
    expect(fetchShortLink).toHaveBeenCalledTimes(3);
    fetchShortLink.mockResolvedValueOnce(new Response('', { status: 503 }));
    await reloaded.submitForm();
    expect(reloaded.confirmOverwrite).toHaveBeenLastCalledWith('work');
    expect(JSON.parse(fetchShortLink.mock.calls[3][1].body).previousQueryString).toBe(retry.queryString);
    reloaded.loadLocalSubscription('work');
    expect(reloaded.input).toBe(work);
    expect(reloaded.includeAutoSelect).toBe(true);
    expect(reloaded.shortLinks.clash).toBe(origin + '/c/work');

    fetchShortLink.mockImplementation(async (_, request) => new Response(JSON.parse(request.body).shortCode));
    reloaded.customShortCode = '';
    await reloaded.submitForm();
    const firstCode = reloaded.shortLinkPath('clash').split('/').at(-1);
    await reloaded.submitForm();
    expect(reloaded.shortLinkPath('clash')).not.toBe('/c/' + firstCode);
    expect(reloaded.customShortCode).toBe('');
    reloaded.loadLocalSubscription(firstCode);
    expect(reloaded.customShortCode).toBe('');
    expect(reloaded.shortLinkPath('clash')).toBe('/c/' + firstCode);
  });

  it('forces an occupied short code only after the confirmation dialog', async () => {
    const entries = new Map();
    const storage = {
      get length() { return entries.size; },
      key: index => [...entries.keys()][index] ?? null,
      getItem: key => entries.get(key) ?? null,
      setItem: (key, value) => entries.set(key, value),
      removeItem: key => entries.delete(key)
    };
    const messages = {
      shortCodeConflict: 'short code conflict',
      localSubscriptionShortLinkFailed: 'short link failed',
      localSubscriptionSaved: 'saved'
    };
    const origin = 'https://example.test';
    const fakeWindow = { location: { origin, search: '' }, APP_TRANSLATIONS: messages };
    const fetchShortLink = vi.fn()
      .mockResolvedValueOnce(new Response('', { status: 409 }))
      .mockResolvedValueOnce(new Response('occupied'));
    const createForm = new Function('window', 'localStorage', 'fetch', 'setTimeout', `
      const store = (${createLocalSubscriptionStore.toString()})();
      (${formLogicFn.toString()})(store);
      return window.formData();
    `);
    const form = createForm(fakeWindow, storage, fetchShortLink, () => {});
    form.$nextTick = callback => callback ? callback() : Promise.resolve();
    const dialog = {
      returnValue: '',
      addEventListener(_, callback) { this.onClose = callback; },
      showModal() {
        this.returnValue = 'force';
        this.onClose?.();
      }
    };
    form.$refs = {
      forceOverwriteDialog: dialog,
      subscriptionResults: { focus: vi.fn(), scrollIntoView: vi.fn() }
    };

    form.input = 'source text';
    form.customShortCode = 'occupied';
    await form.submitForm();

    expect(fetchShortLink).toHaveBeenCalledTimes(2);
    expect(JSON.parse(fetchShortLink.mock.calls[0][1].body).force).toBeUndefined();
    expect(JSON.parse(fetchShortLink.mock.calls[1][1].body).force).toBe(true);
    expect(form.shortLinks.clash).toBe(origin + '/c/occupied');
    expect(form.localSubscriptionStatus).toBe(messages.localSubscriptionSaved);
  });

  it('keeps the conflict error when the force confirmation is cancelled', async () => {
    const entries = new Map();
    const storage = {
      get length() { return entries.size; },
      key: index => [...entries.keys()][index] ?? null,
      getItem: key => entries.get(key) ?? null,
      setItem: (key, value) => entries.set(key, value),
      removeItem: key => entries.delete(key)
    };
    const messages = {
      shortCodeConflict: 'short code conflict',
      localSubscriptionShortLinkFailed: 'short link failed'
    };
    const fakeWindow = { location: { origin: 'https://example.test', search: '' }, APP_TRANSLATIONS: messages };
    const fetchShortLink = vi.fn().mockResolvedValueOnce(new Response('', { status: 409 }));
    const createForm = new Function('window', 'localStorage', 'fetch', 'setTimeout', `
      const store = (${createLocalSubscriptionStore.toString()})();
      (${formLogicFn.toString()})(store);
      return window.formData();
    `);
    const form = createForm(fakeWindow, storage, fetchShortLink, () => {});
    form.$nextTick = callback => callback ? callback() : Promise.resolve();
    const dialog = {
      returnValue: '',
      addEventListener(_, callback) { this.onClose = callback; },
      showModal() {
        this.returnValue = 'cancel';
        this.onClose?.();
      }
    };
    form.$refs = { forceOverwriteDialog: dialog };

    form.input = 'source text';
    form.customShortCode = 'occupied';
    await form.submitForm();

    expect(fetchShortLink).toHaveBeenCalledTimes(1);
    expect(form.shortLinks).toBeNull();
    expect(form.conversionError).toBe(messages.shortCodeConflict);
  });
});
