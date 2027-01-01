import { randomUUID } from 'node:crypto';

function getPath(obj, path) {
  return path.split('.').reduce((acc, part) => (acc == null ? undefined : acc[part]), obj);
}

function setPath(obj, path, value) {
  const parts = path.split('.');
  let cur = obj;
  for (let i = 0; i < parts.length - 1; i += 1) {
    if (cur[parts[i]] == null || typeof cur[parts[i]] !== 'object') cur[parts[i]] = {};
    cur = cur[parts[i]];
  }
  cur[parts[parts.length - 1]] = value;
}

function cloneValue(val) {
  if (val instanceof Date) return new Date(val.getTime());
  if (Array.isArray(val)) return val.map(cloneValue);
  if (val && typeof val === 'object') {
    const out = {};
    for (const [k, v] of Object.entries(val)) out[k] = cloneValue(v);
    return out;
  }
  return val;
}

function matchesQuery(doc, query = {}) {
  for (const [key, expected] of Object.entries(query)) {
    if (key === '$and') {
      if (!Array.isArray(expected) || !expected.every((part) => matchesQuery(doc, part))) return false;
      continue;
    }
    if (key === '$or') {
      if (!Array.isArray(expected) || !expected.some((part) => matchesQuery(doc, part))) return false;
      continue;
    }
    const actual = getPath(doc, key);
    if (expected instanceof RegExp) {
      if (typeof actual !== 'string' || !expected.test(actual)) return false;
      continue;
    }
    if (expected && typeof expected === 'object' && !Array.isArray(expected) && !(expected instanceof Date)) {
      if (Object.keys(expected).some((operator) => !['$in', '$ne', '$gt', '$gte', '$lt', '$lte', '$exists', '$type', '$nin', '$not'].includes(operator))) return false;
      if ('$in' in expected && !expected.$in.includes(actual)) return false;
      if ('$ne' in expected && actual === expected.$ne) return false;
      if ('$gt' in expected && !(actual > expected.$gt)) return false;
      if ('$gte' in expected && !(actual >= expected.$gte)) return false;
      if ('$lt' in expected && !(actual < expected.$lt)) return false;
      if ('$lte' in expected && !(actual <= expected.$lte)) return false;
      if ('$exists' in expected && (actual !== undefined) !== expected.$exists) return false;
      if ('$type' in expected && typeof actual !== expected.$type) return false;
      if ('$nin' in expected && expected.$nin.includes(actual)) return false;
      if ('$not' in expected) {
        const inverse = expected.$not;
        if (inverse instanceof RegExp ? typeof actual === 'string' && inverse.test(actual) : matchesQuery({ value: actual }, { value: inverse })) return false;
      }
      continue;
    }
    if (actual !== expected) return false;
  }
  return true;
}

function applySelect(doc, select) {
  if (!select) return doc;
  const fields = String(select).trim().split(/\s+/).filter(Boolean);
  const out = {};
  for (const field of fields) {
    if (field in doc) out[field] = doc[field];
  }
  return out;
}

function compareValues(a, b, dir) {
  const av = a instanceof Date ? a.getTime() : a;
  const bv = b instanceof Date ? b.getTime() : b;
  if (av === bv) return 0;
  if (av == null) return -1 * dir;
  if (bv == null) return 1 * dir;
  return (av < bv ? -1 : 1) * dir;
}

function applyDefaults(data, defaults = {}) {
  const doc = { ...cloneValue(defaults), ...cloneValue(data) };
  if (!doc._id) doc._id = randomUUID();
  if (doc.email && typeof doc.email === 'string') doc.email = doc.email.toLowerCase();
  return doc;
}

const allStores = [];

export function resetMemoryDb() {
  for (const store of allStores) store.clear();
}

export function createMemoryModel(name, { defaults = {}, timestamps = false, uniqueIndexes = [] } = {}) {
  const store = new Map();
  allStores.push(store);

  function checkUnique(doc, ignoreKey) {
    for (const fields of uniqueIndexes) {
      const targetVals = fields.map((f) => doc[f]);
      if (targetVals.some((v) => v == null)) continue;
      for (const [k, existing] of store.entries()) {
        if (k === ignoreKey) continue;
        if (fields.every((f, idx) => existing[f] === targetVals[idx])) {
          const err = new Error(`Duplicate key on ${name} (${fields.join(', ')})`);
          err.code = 11000;
          throw err;
        }
      }
    }
  }

  function wrapDoc(raw) {
    const key = raw._id;
    const data = cloneValue(raw);
    const doc = {
      ...data,
      get(field) { return getPath(doc, field); },
      set(field, value) { setPath(doc, field, value); return doc; },
      toObject() {
        const plain = {};
        for (const [k, v] of Object.entries(doc)) {
          if (typeof v !== 'function') plain[k] = cloneValue(v);
        }
        return plain;
      },
      async save() {
        if (timestamps) doc.updatedAt = new Date();
        const plain = doc.toObject();
        checkUnique(plain, key);
        store.set(key, plain);
        return doc;
      },
    };
    return doc;
  }

  function makeQuery(execute, { single = false } = {}) {
    let sortSpec = null;
    let selectSpec = null;
    let limitCount = null;
    let isLean = false;

    const run = async () => {
      let rows = await execute();
      if (sortSpec) {
        const entries = Object.entries(sortSpec);
        rows = [...rows].sort((a, b) => {
          for (const [field, dir] of entries) {
            const cmp = compareValues(getPath(a, field), getPath(b, field), dir >= 0 ? 1 : -1);
            if (cmp !== 0) return cmp;
          }
          return 0;
        });
      }
      if (limitCount != null) rows = rows.slice(0, limitCount);
      if (single) {
        const item = rows[0] ?? null;
        if (!item) return null;
        const result = isLean ? cloneValue(item) : wrapDoc(item);
        return selectSpec ? applySelect(isLean ? result : result.toObject(), selectSpec) : result;
      }
      return rows.map((item) => {
        const result = isLean ? cloneValue(item) : wrapDoc(item);
        return selectSpec ? applySelect(isLean ? result : result.toObject(), selectSpec) : result;
      });
    };

    const q = {
      sort(spec) { sortSpec = spec; return q; },
      select(spec) { selectSpec = spec; return q; },
      limit(n) { limitCount = n; return q; },
      lean() { isLean = true; return q; },
      async distinct(field) {
        const rows = await execute();
        return [...new Set(rows.map((r) => getPath(r, field)).filter((v) => v !== undefined))];
      },
      then(resolve, reject) { return run().then(resolve, reject); },
      catch(reject) { return run().catch(reject); },
    };
    return q;
  }

  function applyUpdate(base, update = {}, isInsert = false) {
    const next = cloneValue(base);
    if (update.$set) {
      for (const [k, v] of Object.entries(update.$set)) setPath(next, k, cloneValue(v));
    }
    if (update.$inc) {
      for (const [k, v] of Object.entries(update.$inc)) setPath(next, k, Number(getPath(next, k) || 0) + Number(v));
    }
    if (isInsert && update.$setOnInsert) {
      for (const [k, v] of Object.entries(update.$setOnInsert)) setPath(next, k, cloneValue(v));
    }
    for (const [k, v] of Object.entries(update)) {
      if (!k.startsWith('$')) setPath(next, k, cloneValue(v));
    }
    if (timestamps) {
      if (isInsert && !next.createdAt) next.createdAt = new Date();
      next.updatedAt = new Date();
    }
    return next;
  }

  return {
    find(query = {}) {
      return makeQuery(async () => [...store.values()].filter((d) => matchesQuery(d, query)));
    },
    findOne(query = {}) {
      return makeQuery(async () => [...store.values()].filter((d) => matchesQuery(d, query)), { single: true });
    },
    async create(data) {
      const now = new Date();
      const doc = applyDefaults({
        ...data,
        ...(timestamps ? { createdAt: data.createdAt ? new Date(data.createdAt) : now, updatedAt: data.updatedAt ? new Date(data.updatedAt) : now } : {}),
      }, defaults);
      checkUnique(doc, null);
      store.set(doc._id, doc);
      return wrapDoc(doc);
    },
    async insertMany(docs) {
      const out = [];
      for (const data of docs) out.push(await this.create(data));
      return out;
    },
    async findOneAndUpdate(filter, update, options = {}) {
      const existing = [...store.values()].find((d) => matchesQuery(d, filter));
      if (existing) {
        const updated = applyUpdate(existing, update, false);
        checkUnique(updated, existing._id);
        store.set(existing._id, updated);
        return options.new ? wrapDoc(updated) : wrapDoc(existing);
      }
      if (!options.upsert) return null;
      const inserted = applyDefaults(applyUpdate(filter, update, true), defaults);
      checkUnique(inserted, null);
      store.set(inserted._id, inserted);
      return wrapDoc(inserted);
    },
    async updateOne(filter, update, options = {}) {
      const existing = [...store.values()].find((d) => matchesQuery(d, filter));
      if (existing) {
        const updated = applyUpdate(existing, update, false);
        checkUnique(updated, existing._id);
        store.set(existing._id, updated);
        return { matchedCount: 1, modifiedCount: 1 };
      }
      if (!options.upsert) return { matchedCount: 0, modifiedCount: 0 };
      const inserted = applyDefaults(applyUpdate(filter, update, true), defaults);
      checkUnique(inserted, null);
      store.set(inserted._id, inserted);
      return { matchedCount: 0, modifiedCount: 0, upsertedCount: 1 };
    },
    async deleteOne(filter) {
      const existing = [...store.values()].find((d) => matchesQuery(d, filter));
      if (!existing) return { deletedCount: 0 };
      store.delete(existing._id);
      return { deletedCount: 1 };
    },
    async deleteMany(filter = {}) {
      let deletedCount = 0;
      for (const [key, doc] of store.entries()) {
        if (matchesQuery(doc, filter)) {
          store.delete(key);
          deletedCount += 1;
        }
      }
      return { deletedCount };
    },
    async countDocuments(query = {}) {
      return [...store.values()].filter((d) => matchesQuery(d, query)).length;
    },
    async distinct(field, query = {}) {
      return [...new Set([...store.values()].filter((d) => matchesQuery(d, query)).map((d) => getPath(d, field)).filter((v) => v !== undefined))];
    },
    async exists(query = {}) {
      const found = [...store.values()].find((d) => matchesQuery(d, query));
      return found ? { _id: found._id } : null;
    },
    clear() {
      store.clear();
    },
  };
}
