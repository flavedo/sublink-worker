export const createLocalSubscriptionStore = (getStorage = () => localStorage) => {
    const prefix = 'sublink:subscription:';
    const isValidKey = (key) => /^[a-zA-Z0-9_-]+$/.test(key);

    const read = (key) => {
        const value = getStorage().getItem(prefix + key);
        try {
            const record = JSON.parse(value);
            if (record && typeof record.queryString === 'string' && typeof record.shortLinkReady === 'boolean') {
                return record;
            }
        } catch {
            // Ignore malformed records.
        }
        return null;
    };

    const save = (key, record) => {
        getStorage().setItem(prefix + key, JSON.stringify(record));
    };

    return {
        isValidKey,
        createKey() {
            let key;
            do {
                const bytes = crypto.getRandomValues(new Uint8Array(6));
                key = Array.from(bytes, (byte) => byte.toString(16).padStart(2, '0')).join('');
            } while (getStorage().getItem(prefix + key) !== null);
            return key;
        },
        listKeys() {
            const storage = getStorage();
            return Array.from({ length: storage.length }, (_, index) => storage.key(index))
                .filter((key) => key?.startsWith(prefix))
                .map((key) => key.slice(prefix.length))
                .filter(isValidKey)
                .sort();
        },
        read,
        save,
        markShortLinkReady(key, queryString) {
            const record = read(key);
            if (record?.queryString !== queryString) return false;
            save(key, { queryString, shortLinkReady: true });
            return true;
        },
        remove(key) {
            getStorage().removeItem(prefix + key);
        }
    };
};
