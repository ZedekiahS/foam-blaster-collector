'use strict';

// Synchronous local storage only. These records are private notes, never public votes.
const STORAGE_KEY = 'nerf-atlas.private-store.v1';
const SCHEMA_VERSION = 1;

function fault(code, message, cause) {
  const error = new Error(message);
  error.code = code;
  if (cause) error.cause = cause;
  return error;
}

function requireValue(condition, message) {
  if (!condition) throw fault('INVALID_INPUT', message);
}

function isObject(value) {
  return value !== null && typeof value === 'object' && !Array.isArray(value);
}

function validId(value) {
  return typeof value === 'string' && value.length > 0 && value.trim() === value && !/[\u0000-\u001f]/.test(value);
}

function copy(value) {
  return JSON.parse(JSON.stringify(value));
}

function isPromise(value) {
  return value && typeof value.then === 'function';
}

function scoreIsValid(value) {
  return Number.isInteger(value) && value >= 1 && value <= 10;
}

function timestampIsValid(value) {
  return typeof value === 'string' && value.length > 0 && Number.isFinite(Date.parse(value));
}

function targetDateIsValid(value) {
  return value === '' || (typeof value === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(value) && Number.isFinite(Date.parse(value + 'T00:00:00Z')));
}

function catalogueIndex(models) {
  requireValue(Array.isArray(models), '图鉴型号必须是数组。');
  const modelIds = new Set();
  const variants = new Map();
  models.forEach(function (model) {
    requireValue(isObject(model) && validId(model.id), '型号 ID 无效。');
    requireValue(!modelIds.has(model.id), '型号 ID 重复。');
    modelIds.add(model.id);
    const entries = model.variantIds || model.variants;
    requireValue(Array.isArray(entries), '型号必须提供 variantIds 或 variants。');
    entries.forEach(function (entry) {
      const id = typeof entry === 'string' ? entry : entry && entry.id;
      requireValue(validId(id) && !variants.has(id), '版本 ID 无效或重复。');
      if (isObject(entry) && entry.modelId !== undefined) {
        requireValue(entry.modelId === model.id, '版本不属于该型号。');
      }
      variants.set(id, model.id);
    });
  });
  return { models: modelIds, variants: variants };
}

function createStore(storageAdapter, catalogModels) {
  requireValue(storageAdapter && typeof storageAdapter.get === 'function' && typeof storageAdapter.set === 'function', '需要同步本地存储适配器。');
  const catalog = catalogueIndex(catalogModels);

  function checkReference(modelId, variantId, allowUnknown) {
    requireValue(validId(modelId) && catalog.models.has(modelId), '型号不存在。');
    if (variantId === null && allowUnknown) return;
    requireValue(validId(variantId) && catalog.variants.get(variantId) === modelId, '请选定属于此型号的版本。');
  }

  function checkPhotos(photos) {
    requireValue(Array.isArray(photos) && photos.every(function (path) { return typeof path === 'string' && path.length > 0; }), '照片必须是本地文件路径数组。');
  }

  function validateData(data) {
    requireValue(isObject(data) && data.schemaVersion === SCHEMA_VERSION && data.scope === 'private-local', '本地数据格式不受支持。');
    requireValue(Number.isSafeInteger(data.nextId) && data.nextId > 0, '本地记录序号无效。');
    requireValue(Array.isArray(data.items) && Array.isArray(data.wanted) && Array.isArray(data.reviews) && Array.isArray(data.collectionSets), '本地记录缺少必要列表。');
    const ids = new Set();
    function checkRecordId(id) {
      requireValue(validId(id) && !ids.has(id), '记录 ID 无效或重复。');
      ids.add(id);
    }
    const coveredModels = new Set();
    if (data.photoArchive !== undefined) {
      requireValue(Array.isArray(data.photoArchive), '未关联的本机照片记录无效。');
      data.photoArchive.forEach(group => {
        checkReference(group.modelId, group.variantId, true);
        checkPhotos(group.photos);
        requireValue(group.photos.length && (!group.coverPhoto || group.photos.includes(group.coverPhoto)), '本机照片组无效。');
      });
    }
    data.items.forEach(function (item) {
      requireValue(isObject(item), '收藏记录无效。');
      checkRecordId(item.id);
      checkReference(item.modelId, item.variantId, true);
      requireValue(Number.isSafeInteger(item.quantity) && item.quantity > 0, '收藏数量必须是正整数。');
      requireValue(typeof item.note === 'string', '收藏备注必须是文字。');
      checkPhotos(item.photos);
      if (item.coverPhoto !== undefined) {
        requireValue(item.photos.includes(item.coverPhoto), '本机封面必须是这条收藏中的照片。');
        requireValue(!coveredModels.has(item.modelId), '同一型号只能设置一张本机封面。');
        coveredModels.add(item.modelId);
      }
    });
    const wantedIds = new Set();
    data.wanted.forEach(function (id) {
      requireValue(validId(id) && catalog.variants.has(id) && !wantedIds.has(id), '想收版本不存在或重复。');
      wantedIds.add(id);
    });
    data.collectionSets.forEach(function (set) {
      requireValue(isObject(set), '收藏集无效。');
      checkRecordId(set.id);
      requireValue(typeof set.name === 'string' && set.name === set.name.trim() && set.name.length > 0 && set.name.length <= 40, '收藏集名称无效。');
      requireValue(targetDateIsValid(set.targetDate), '收藏集目标日期无效。');
      requireValue(Array.isArray(set.modelIds), '收藏集型号列表无效。');
      const setModels = new Set();
      set.modelIds.forEach(function (modelId) {
        requireValue(validId(modelId) && catalog.models.has(modelId) && !setModels.has(modelId), '收藏集型号不存在或重复。');
        setModels.add(modelId);
      });
    });
    const reviewed = new Set();
    data.reviews.forEach(function (review) {
      requireValue(isObject(review), '体验记录无效。');
      checkRecordId(review.id);
      checkReference(review.modelId, review.variantId, false);
      requireValue(review.userId === 'local' && !reviewed.has(review.variantId), '同一版本只能保留一份当前私人评分。');
      reviewed.add(review.variantId);
      requireValue(scoreIsValid(review.currentScore), '评分必须是 1 至 10 的整数。');
      requireValue(typeof review.text === 'string' && Array.isArray(review.history) && review.history.length > 0 && Array.isArray(review.replies), '体验记录格式无效。');
      review.history.forEach(function (entry) {
        requireValue(isObject(entry) && scoreIsValid(entry.score) && typeof entry.text === 'string' && timestampIsValid(entry.at), '体验历史无效。');
      });
      const latest = review.history[review.history.length - 1];
      requireValue(review.currentScore === latest.score && review.text === latest.text && review.updatedAt === latest.at, '当前体验与历史记录不一致。');
      review.replies.forEach(function (reply) {
        requireValue(isObject(reply), '回复记录无效。');
        checkRecordId(reply.id);
        requireValue(typeof reply.text === 'string' && reply.text.trim().length > 0 && timestampIsValid(reply.at), '回复内容无效。');
      });
    });
    return data;
  }

  let raw;
  try {
    raw = storageAdapter.get(STORAGE_KEY);
    if (isPromise(raw)) throw new Error('本地存储适配器必须同步读取。');
  } catch (error) {
    throw fault('STORAGE_READ_FAILED', '读取本机数据失败，原有数据未被覆盖。', error);
  }
  let state;
  if (raw === undefined) {
    state = { schemaVersion: SCHEMA_VERSION, scope: 'private-local', nextId: 1, items: [], wanted: [], reviews: [], collectionSets: [] };
  } else {
    try {
      const upgraded = copy(raw);
      if (isObject(upgraded) && upgraded.schemaVersion === SCHEMA_VERSION && upgraded.scope === 'private-local' && upgraded.collectionSets === undefined) upgraded.collectionSets = [];
      validateData(upgraded);
      state = upgraded;
    } catch (error) {
      throw fault('CORRUPT_STORAGE', '本机数据无法读取，请保留原数据后处理，程序未自动清空。', error);
    }
  }

  function nextId(data, prefix) {
    const used = new Set(data.items.concat(data.reviews, data.collectionSets).map(function (entry) { return entry.id; }));
    data.reviews.forEach(function (review) { review.replies.forEach(function (reply) { used.add(reply.id); }); });
    let id;
    do {
      requireValue(Number.isSafeInteger(data.nextId + 1), '本地记录序号已超出范围。');
      id = prefix + '-' + data.nextId++;
    } while (used.has(id));
    return id;
  }

  function change(edit) {
    const next = copy(state);
    const result = edit(next);
    validateData(next);
    try {
      const written = storageAdapter.set(STORAGE_KEY, copy(next));
      if (written === false || isPromise(written)) throw new Error('本地存储未同步确认保存。');
    } catch (error) {
      throw fault('STORAGE_WRITE_FAILED', '保存到本机失败，本次修改未生效。', error);
    }
    state = next;
    return copy(result);
  }

  function saveItem(input) {
    requireValue(isObject(input), '收藏内容无效。');
    checkReference(input.modelId, input.variantId, true);
    requireValue(Number.isSafeInteger(input.quantity) && input.quantity > 0, '收藏数量必须是正整数。');
    const note = input.note === undefined ? '' : input.note;
    const photos = input.photos === undefined ? [] : input.photos;
    requireValue(typeof note === 'string', '收藏备注必须是文字。');
    checkPhotos(photos);
    if (input.id !== undefined) requireValue(validId(input.id), '收藏记录 ID 无效。');
    return change(function (next) {
      const index = input.id === undefined ? -1 : next.items.findIndex(function (item) { return item.id === input.id; });
      if (index >= 0) requireValue(next.items[index].modelId === input.modelId, '已有收藏记录不能移到其他型号。');
      const item = { id: input.id || nextId(next, 'item'), modelId: input.modelId, variantId: input.variantId, quantity: input.quantity, note: note, photos: photos.slice() };
      if (input.coverPhoto === undefined) {
        const previous = index >= 0 ? next.items[index].coverPhoto : undefined;
        if (photos.includes(previous)) item.coverPhoto = previous;
      } else if (input.coverPhoto !== null && input.coverPhoto !== '') {
        // Transfer the model's cover in the same storage write as the photo edit.
        next.items.forEach(function (entry) {
          if (entry.modelId === item.modelId) delete entry.coverPhoto;
        });
        item.coverPhoto = input.coverPhoto;
      }
      if (index < 0) next.items.push(item);
      else next.items[index] = item;
      return item;
    });
  }

  function removeItem(id) {
    requireValue(validId(id), '收藏记录 ID 无效。');
    if (!state.items.some(function (item) { return item.id === id; })) return false;
    return change(function (next) {
      next.items = next.items.filter(function (item) { return item.id !== id; });
      return true;
    });
  }

  function toggleWanted(variantId) {
    requireValue(validId(variantId) && catalog.variants.has(variantId), '想收版本不存在。');
    return change(function (next) {
      const index = next.wanted.indexOf(variantId);
      if (index >= 0) next.wanted.splice(index, 1);
      else next.wanted.push(variantId);
      return index < 0;
    });
  }

  function saveCollectionSet(input) {
    requireValue(isObject(input), '收藏集内容无效。');
    const name = typeof input.name === 'string' ? input.name.trim() : '';
    const targetDate = input.targetDate === undefined ? '' : input.targetDate;
    const modelIds = Array.isArray(input.modelIds) ? input.modelIds.slice() : null;
    requireValue(name.length > 0 && name.length <= 40, '收藏集名称需为 1 至 40 个字符。');
    requireValue(targetDateIsValid(targetDate), '收藏集目标日期无效。');
    requireValue(modelIds && modelIds.length > 0, '收藏集至少需要选择一个型号。');
    const unique = new Set();
    modelIds.forEach(function (modelId) {
      requireValue(validId(modelId) && catalog.models.has(modelId) && !unique.has(modelId), '收藏集型号不存在或重复。');
      unique.add(modelId);
    });
    if (input.id !== undefined) requireValue(validId(input.id), '收藏集 ID 无效。');
    return change(function (next) {
      const index = input.id === undefined ? -1 : next.collectionSets.findIndex(function (entry) { return entry.id === input.id; });
      if (input.id !== undefined) requireValue(index >= 0, '收藏集不存在。');
      const set = { id: input.id || nextId(next, 'set'), name: name, targetDate: targetDate, modelIds: modelIds };
      if (index < 0) next.collectionSets.push(set);
      else next.collectionSets[index] = set;
      return set;
    });
  }

  function removeCollectionSet(id) {
    requireValue(validId(id), '收藏集 ID 无效。');
    if (!state.collectionSets.some(function (entry) { return entry.id === id; })) return false;
    return change(function (next) {
      next.collectionSets = next.collectionSets.filter(function (entry) { return entry.id !== id; });
      return true;
    });
  }

  function saveReview(input, ensureOwned = false) {
    requireValue(isObject(input), '体验内容无效。');
    checkReference(input.modelId, input.variantId, false);
    requireValue(scoreIsValid(input.score), '评分必须是 1 至 10 的整数。');
    if (input.text !== undefined) requireValue(typeof input.text === 'string', '体验内容必须是文字。');
    return change(function (next) {
      if (ensureOwned && !next.items.some(item => item.modelId === input.modelId)) {
        next.items.push({ id: nextId(next, 'item'), modelId: input.modelId, variantId: input.variantId, quantity: 1, note: '', photos: [] });
      }
      let review = next.reviews.find(function (entry) { return entry.variantId === input.variantId; });
      const at = new Date().toISOString();
      const text = input.text === undefined ? (review ? review.text : '') : input.text;
      if (!review) {
        review = { id: nextId(next, 'review'), userId: 'local', modelId: input.modelId, variantId: input.variantId, currentScore: input.score, text: text, updatedAt: at, history: [], replies: [] };
        next.reviews.push(review);
      }
      review.currentScore = input.score;
      review.text = text;
      review.updatedAt = at;
      const entry = { score: input.score, text: text, at: at };
      if (input.published === true) entry.published = true;
      review.history.push(entry);
      return review;
    });
  }

  // A model has one public review, but each version can have a private history.
  // Old records have no provenance. Never infer publication from identical text or scores.
  function privateReview(review) {
    const history = review.history.filter(entry => entry.published !== true);
    const latest = history[history.length - 1];
    return latest && Object.assign({}, review, { history, currentScore: latest.score, text: latest.text, updatedAt: latest.at });
  }

  function removePublishedReviews(modelId) {
    requireValue(catalog.models.has(modelId), '型号不存在。');
    if (!state.reviews.some(review => review.modelId === modelId && review.history.some(entry => entry.published === true))) return false;
    return change(function (next) {
      next.reviews = next.reviews.map(review => review.modelId === modelId ? privateReview(review) : review).filter(Boolean);
      return true;
    });
  }

  function addReply(reviewId, text) {
    requireValue(validId(reviewId) && state.reviews.some(function (review) { return review.id === reviewId; }), '体验记录不存在。');
    requireValue(typeof text === 'string' && text.trim().length > 0, '回复不能为空。');
    return change(function (next) {
      const review = next.reviews.find(function (entry) { return entry.id === reviewId; });
      const reply = { id: nextId(next, 'reply'), text: text.trim(), at: new Date().toISOString() };
      review.replies.push(reply);
      return reply;
    });
  }

  function stats() {
    const modelIds = new Set(state.items.map(function (item) { return item.modelId; }));
    const variantIds = new Set(state.items.filter(function (item) { return item.variantId !== null; }).map(function (item) { return item.variantId; }));
    const unknown = state.items.filter(function (item) { return item.variantId === null; });
    return {
      modelCount: modelIds.size,
      variantCount: variantIds.size,
      itemCount: state.items.reduce(function (sum, item) { return sum + item.quantity; }, 0),
      unknownCount: unknown.reduce(function (sum, item) { return sum + item.quantity; }, 0),
      wantedCount: state.wanted.length,
      recordCount: state.items.length,
      unknownRecordCount: unknown.length
    };
  }

  // Whitelist the fields shared by both editions. Imported data cannot set publication flags.
  function textRecords(data) {
    return {
      schemaVersion: SCHEMA_VERSION, scope: 'private-local', nextId: data.nextId,
      items: data.items.map(function (item) {
        return { id: item.id, modelId: item.modelId, variantId: item.variantId, quantity: item.quantity, note: item.note, photos: [] };
      }),
      wanted: data.wanted.slice(),
      collectionSets: data.collectionSets.map(function (set) {
        return { id: set.id, name: set.name, targetDate: set.targetDate, modelIds: set.modelIds.slice() };
      }),
      reviews: data.reviews.map(function (review) {
        return {
          id: review.id, userId: 'local', modelId: review.modelId, variantId: review.variantId,
          currentScore: review.currentScore, text: review.text, updatedAt: review.updatedAt,
          history: review.history.map(function (entry) { return { score: entry.score, text: entry.text, at: entry.at }; }),
          replies: review.replies.map(function (reply) { return { id: reply.id, text: reply.text, at: reply.at }; })
        };
      })
    };
  }

  function exportBackup() {
    return {
      app: '软弹收藏家', backupVersion: 1, exportedAt: new Date().toISOString(),
      photosOmitted: state.items.reduce(function (count, item) { return count + item.photos.length; }, 0),
      data: textRecords(Object.assign({}, state, { reviews: state.reviews.map(privateReview).filter(Boolean) }))
    };
  }

  function readBackup(text) {
    try {
      requireValue(typeof text === 'string' && text.trim().length > 0, '请先粘贴备份文字。');
      requireValue(text.length <= 5 * 1024 * 1024, '备份文字过大，请确认粘贴的是文字记录备份。');
      let backup;
      try { backup = JSON.parse(text); }
      catch (_) { throw new Error('备份文字不完整或格式错误，请重新粘贴。'); }
      requireValue(isObject(backup) && backup.app === '软弹收藏家', '这不是软弹收藏家的文字备份。');
      requireValue(backup.backupVersion === undefined || backup.backupVersion === 1, '此备份版本暂不支持，请更新小程序后重试。');
      requireValue(timestampIsValid(backup.exportedAt), '备份时间无效，请检查备份内容。');
      requireValue(isObject(backup.data), '备份缺少收藏记录。');
      const data = backup.data;
      // Never treat a pasted path as an on-device file, including archived photos.
      delete data.photoArchive;
      if (data.collectionSets === undefined) data.collectionSets = [];
      validateData(data);
      if (backup.photosOmitted !== undefined) requireValue(Number.isSafeInteger(backup.photosOmitted) && backup.photosOmitted >= 0, '备份照片数量无效。');
      return {
        data: textRecords(data),
        summary: {
          itemCount: data.items.length, wantedCount: data.wanted.length,
          collectionSetCount: data.collectionSets.length, reviewCount: data.reviews.length,
          photoCount: data.items.reduce(function (count, item) { return count + item.photos.length; }, backup.photosOmitted || 0)
        }
      };
    } catch (error) {
      throw fault('INVALID_BACKUP', error.message || '备份无法读取，原有记录未被修改。', error);
    }
  }

  function inspectBackup(text) { return readBackup(text).summary; }

  function restoreBackup(text, confirmed, { keepLocalPhotos = false } = {}) {
    requireValue(confirmed === true, '请先确认替换当前设备的文字记录。');
    const backup = readBackup(text);
    return change(function (next) {
      const archive = next.photoArchive || [];
      if (keepLocalPhotos) {
        const byId = new Map(backup.data.items.map(item => [item.id, item]));
        for (const local of next.items) {
          if (!local.photos.length) continue;
          const item = byId.get(local.id);
          const { modelId, variantId, photos, coverPhoto } = local;
          if (item && item.modelId === modelId && item.variantId === variantId) {
            item.photos = photos;
            if (coverPhoto) item.coverPhoto = coverPhoto;
          } else {
            archive.push({ modelId, variantId, photos, coverPhoto });
          }
        }
      }
      Object.keys(next).forEach(function (key) { delete next[key]; });
      Object.assign(next, backup.data);
      if (archive.length) next.photoArchive = archive;
      return backup.summary;
    });
  }

  function recoverPhotos(index) {
    return change(next => {
      const group = next.photoArchive && next.photoArchive[index];
      requireValue(Number.isInteger(index) && group, '这组照片已取回，请刷新后重试。');
      const item = { id: nextId(next, 'item'), modelId: group.modelId, variantId: group.variantId, quantity: 1, note: '', photos: group.photos };
      if (group.coverPhoto && !next.items.some(other => other.modelId === group.modelId && other.coverPhoto)) item.coverPhoto = group.coverPhoto;
      next.items.push(item);
      next.photoArchive.splice(index, 1);
      return item;
    });
  }

  return { snapshot: function () { return copy(state); }, saveItem: saveItem, removeItem: removeItem, toggleWanted: toggleWanted, saveCollectionSet: saveCollectionSet, removeCollectionSet: removeCollectionSet, saveReview: saveReview, removePublishedReviews, addReply: addReply, stats: stats, exportBackup: exportBackup, inspectBackup: inspectBackup, restoreBackup, recoverPhotos };
}

// Aggregate one variant only. A later current record replaces the same user's old vote.
// Explicit updatedAt wins when both exist; otherwise later input wins. Equal dates also use later input.
function aggregateRatings(records) {
  requireValue(Array.isArray(records), '评分记录必须是数组。');
  const latest = new Map();
  let variantId;
  records.forEach(function (record) {
    requireValue(isObject(record) && validId(record.userId) && validId(record.variantId) && scoreIsValid(record.currentScore), '评分记录须含用户、版本和 1 至 10 的当前分。');
    if (variantId === undefined) variantId = record.variantId;
    requireValue(variantId === record.variantId, '不同版本的评分不能混合计算。');
    if (record.updatedAt !== undefined) requireValue(timestampIsValid(record.updatedAt), '评分更新时间无效。');
    const prior = latest.get(record.userId);
    if (!prior || record.updatedAt === undefined || prior.updatedAt === undefined || Date.parse(record.updatedAt) >= Date.parse(prior.updatedAt)) latest.set(record.userId, record);
  });
  const total = Array.from(latest.values()).reduce(function (sum, record) { return sum + record.currentScore; }, 0);
  return { total: total, count: latest.size, average: latest.size ? total / latest.size : null };
}

module.exports = { createStore: createStore, aggregateRatings: aggregateRatings, STORAGE_KEY: STORAGE_KEY };
