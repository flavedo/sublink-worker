function defaultGetName(item) {
    return item?.name || item?.tag || '';
}

function defaultSetName(item, name) {
    if (item) {
        if ('name' in item) {
            item.name = name;
        } else if ('tag' in item) {
            item.tag = name;
        }
    }
}

function defaultIsSame(a, b) {
    return JSON.stringify(a) === JSON.stringify(b);
}

export function addProxyWithDedup(collection, proxy, { getName = defaultGetName, setName = defaultSetName, isSame = defaultIsSame, exactName = false } = {}) {
    if (!proxy) return;
    if (!Array.isArray(collection)) {
        throw new Error('addProxyWithDedup expects the target collection to be an array');
    }

    let candidate = proxy;
    const targetName = getName(candidate) || '';
    const identicalIndex = collection.findIndex(item => isSame(item, candidate));
    if (identicalIndex >= 0) {
        return getName(collection[identicalIndex]);
    }

    const names = collection.map(item => getName(item) || '');
    const matchingNames = targetName ? names.filter(name => exactName ? name === targetName : name.includes(targetName)) : [];
    if (typeof setName === 'function' && matchingNames.length) {
        let suffix = matchingNames.length + 1;
        while (exactName && names.includes(`${targetName} ${suffix}`)) suffix++;
        const updated = setName(candidate, `${targetName} ${suffix}`);
        if (typeof updated !== 'undefined') {
            candidate = updated;
        }
    }

    collection.push(candidate);
    return getName(candidate);
}
