'use strict';

const references = require('../data/image-covers');
const { isBlockedImage, isFandomImage } = require('./image-source');

// Each list keeps its own attempts. Private paths never enter the shared public index.
class ListCovers {
  constructor() { this.states = new Map(); }

  sync(items) {
    const photos = new Map();
    for (const item of items) if (item.coverPhoto) photos.set(item.modelId, item.coverPhoto);
    for (const [id, state] of this.states) {
      const photo = photos.get(id);
      if (state.photo !== photo) {
        state.photo = photo;
        state.missing = false;
        state.attempt++;
      }
      photos.delete(id);
    }
    // Attempt zero belongs to the original public cover, even if its load is still pending.
    for (const [id, photo] of photos) this.states.set(id, { photo, attempt: 1 });
  }

  current(id) {
    const state = this.states.get(id);
    if (state && state.photo && !state.missing) return { src: state.photo, local: true };
    if (state && state.failed) return null;
    return references[id] || null;
  }

  priority(id) {
    // A transient error keeps its place for retry. Known blocks still sort last.
    const cover = this.current(id) || (this.canRetry(id) && references[id]);
    if (!cover) return 4;
    if (cover.local) return 0;
    if (cover.src.startsWith('/')) return 1;
    const state = this.states.get(id);
    return isFandomImage(cover.src) && !(state && state.loaded) ? 3 : 2;
  }

  card(id) {
    const state = this.states.get(id);
    return { cover: this.current(id), coverAttempt: state ? state.attempt : 0 };
  }

  canRetry(id) {
    const state = this.states.get(id);
    return !!(state && state.failed && !state.blocked && (!state.photo || state.missing));
  }

  retry(id, path, changes) {
    if (!this.canRetry(id)) return;
    const state = this.states.get(id);
    state.failed = false;
    state.attempt++;
    if (path) {
      changes[path + '.cover'] = references[id];
      changes[path + '.coverAttempt'] = state.attempt;
    }
  }

  // A missing private file falls back once to the public cover, without forgetting a known block.
  result(event, path, loaded) {
    const { id, attempt = 0 } = event.currentTarget.dataset;
    const state = this.states.get(id) || { attempt: 0 };
    if (Number(attempt) !== state.attempt) return;
    const cover = this.current(id);
    if (!cover) return;
    if (loaded && !isBlockedImage(cover.src, event.detail)) {
      if (!cover.local && isFandomImage(cover.src)) {
        state.loaded = true;
        this.states.set(id, state);
      }
      return;
    }
    this.states.set(id, state);
    const changes = {};
    if (cover.local) {
      state.missing = true;
      changes[path + '.coverAttempt'] = ++state.attempt;
    } else {
      state.failed = true;
      state.blocked = loaded;
    }
    changes[path + '.cover'] = this.current(id);
    if (this.canRetry(id)) changes.hasImageErrors = true;
    return changes;
  }
}

module.exports = ListCovers;
