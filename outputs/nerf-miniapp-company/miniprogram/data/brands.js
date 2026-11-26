'use strict';

const brands = [
  {
    id: 'nerf',
    name: 'NERF',
    label: 'NERF 图鉴',
    shortLabel: 'NERF',
    tagline: '让大家一起动起来、玩起来',
    className: 'brand-nerf',
    heroImage: '/assets/arena-hero.jpg',
    projectileLabel: '软镖 · 球形弹 · 泡棉弹体'
  },
  {
    id: 'dart-zone',
    name: 'Dart Zone',
    label: 'Dart Zone 图鉴',
    shortLabel: 'DART ZONE',
    tagline: '让每位玩家都能尽情赢下对战',
    className: 'brand-dart-zone',
    heroImage: '/assets/dart-zone-hero-v1.jpg',
    projectileLabel: '软镖 · 圆弹'
  },
  {
    id: 'xshot',
    name: 'ZURU XSHOT',
    label: 'XSHOT 图鉴',
    shortLabel: 'XSHOT',
    tagline: '重新想象每一次玩乐',
    className: 'brand-xshot',
    heroImage: '/assets/xshot-hero-v1.jpg',
    projectileLabel: '软镖 · Chaos 圆弹'
  }
];

const byId = Object.fromEntries(brands.map(brand => [brand.id, brand]));

function getBrand(id) {
  return byId[id] || byId.nerf;
}

module.exports = { brands, byId, getBrand };
