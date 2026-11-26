// Attribution-rich compatibility view; list pages import image-covers directly.
const covers = require('./image-covers');
const openImages = require('./open-images');
module.exports = Object.fromEntries(Object.entries(covers).map(([id, cover]) => [id, openImages[id] || Object.assign({}, cover, { publicationRights: 'reference-only', remote: true })]));
