import { describe, it, expect, vi } from 'vitest';
import { formLogicFn } from '../src/components/formLogic.js';
import { createLocalSubscriptionStore } from '../src/components/localSubscriptions.js';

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
    expect(typeof data.toggleAccordion).toBe('function');
    expect(data.showAdvanced).toBe(false);
    expect(data.autoNodesOpen).toBe(false);
    expect(data.manualNodesOpen).toBe(false);
  });
});

describe('local subscriptions', () => {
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
    const openForm = () => createForm(fakeWindow, storage, fetchShortLink, () => {});
    const form = openForm();
    const home = 'first node\nsecond node';
    const work = 'different subscription + config';

    form.input = home;
    form.filterNotices = true;
    form.noticeKeywords = '推广入口';
    await form.submitForm();
    form.customShortCode = 'home';
    await form.saveLocalSubscription();
    expect(form.displayedLinks.clash).toBe(origin + '/c/home');

    form.input = work;
    form.filterNotices = false;
    form.compactNames = true;
    await form.submitForm();
    form.customShortCode = 'work';
    await form.saveLocalSubscription();
    expect(form.localSubscriptionStatus).toBe(messages.localSubscriptionShortLinkFailed);
    expect(form.displayedLinks.clash).toContain('/clash?');

    const reloaded = openForm();
    reloaded.refreshLocalSubscriptions();
    expect(reloaded.savedSubscriptionKeys).toEqual(['home', 'work']);
    reloaded.loadLocalSubscription('home');
    expect(reloaded.input).toBe(home);
    expect(reloaded.filterNotices).toBe(true);
    expect(reloaded.noticeKeywords).toBe('推广入口');
    expect(reloaded.compactNames).toBe(false);
    expect(reloaded.displayedLinks.surge).toBe(origin + '/s/home');
    reloaded.loadLocalSubscription('work');
    expect(reloaded.input).toBe(work);
    expect(reloaded.filterNotices).toBe(false);
    expect(reloaded.noticeKeywords).toBe('');
    expect(reloaded.compactNames).toBe(true);
    expect(reloaded.localSubscriptionStatus).toBe(messages.localSubscriptionShortLinkPending);
    expect(fetchShortLink).toHaveBeenCalledTimes(2);
    await reloaded.saveLocalSubscription();
    expect(reloaded.displayedLinks.surge).toBe(origin + '/s/work');
    expect(reloaded.localSubscriptionStatus).toBe(messages.localSubscriptionSaved);
    expect(fetchShortLink).toHaveBeenCalledTimes(3);
    const retry = new URL(fetchShortLink.mock.calls[2][0], origin);
    expect(retry.searchParams.get('shortCode')).toBe('work');
    expect(new URL(retry.searchParams.get('url')).searchParams.get('config')).toBe(work);
    expect(new URL(retry.searchParams.get('url')).searchParams.get('compact_names')).toBe('true');
  });
});
