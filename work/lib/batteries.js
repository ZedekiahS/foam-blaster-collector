'use strict';

// Normalize in place: matching only the first cell group loses alternatives and
// accidentally moves a later connector/accessory note onto the first group.
const sizes = { AA: '5号', AAA: '7号', C: '2号', D: '1号' };

function clean(value) {
  return String(value || '')
    .replace(/&#91;/g, '[').replace(/&#93;/g, ']').replace(/\[\d+\]/g, '')
    .replace(/\{\{cite\s+web[\s\S]*$/i, '').replace(/["“”]/g, '')
    .replace(/\s+/g, ' ').trim();
}

function batteryLabel(value) {
  return clean(value)
    .replace(/\b(\d+)\s*(AAA|AA|C|D)\b(?:\s+(alkaline)\b)?(?:\s+batter(?:y|ies))?/gi,
      (_, count, size, alkaline) => count + ' 节 ' + size.toUpperCase() + '（' + sizes[size.toUpperCase()] + '）' + (alkaline ? '碱性' : '') + '电池')
    .replace(/\b(\d+(?:\.\d+)?)\s*(?:volts?|v)\b/gi, '$1 V')
    .replace(/\binternal rechargeable battery\b/gi, '内置可充电电池')
    .replace(/\brechargeable\s+NiMH\s+batter(?:y|ies)(?:\s+pack)?\b/gi, '可充电镍氢电池')
    .replace(/\brechargeable\s+(?:lithium[- ]ion|Li-ion)\s+batter(?:y|ies)(?:\s+pack)?\b/gi, '可充电锂离子电池')
    .replace(/\bLiPo\s+batter(?:y|ies)(?:\s+pack)?\b/gi, 'LiPo 电池')
    .replace(/\brechargeable battery pack\b/gi, '可充电电池组')
    .replace(/\brechargeable battery\b/gi, '可充电电池')
    .replace(/\bconnector\b/gi, '接口')
    .replace(/\bglow-in-the-dark(?: feature)?\b/gi, '夜光功能')
    .replace(/\bglow feature\b/gi, '发光功能')
    .replace(/\bflashlight\b/gi, '照明')
    .replace(/\blights?\b/gi, '灯光').replace(/\bsounds?\b/gi, '音效')
    .replace(/\bcamera\b/gi, '相机')
    .replace(/\bmotor\b/gi, '电机')
    .replace(/\bor\b/gi, '或').replace(/\band\b/gi, '和')
    .replace(/\(([^()]*)\)/g, '（$1）')
    .trim();
}

function includedBattery(value) {
  const text = clean(value);
  const groups = Array.from(text.matchAll(/\b(\d+)\s+((?:(?:\d+(?:\.\d+)?)\s*v\s+)?rechargeable\s+(?:(?:NiMH|lithium[- ]ion|Li-ion)\s+)?battery(?:\s+pack)?)\b/gi));
  return groups.map(match => match[1] + ' 块 ' + batteryLabel(match[2]) + '（随附）').join('；');
}

function manualBattery(model) {
  const modes = (model.units || []).flatMap(unit => unit.modes || []);
  // This only describes firing. Never infer that lights/accessories use no cells.
  return modes.length && modes.every(mode => mode.power === 'manual') ? '发射无需电池' : '';
}

function resolveBattery(model, row, overrides) {
  const override = overrides && overrides[model.id];
  if (override) return { value: override.value, basis: override.verification, sources: override.sources };
  if (row.b) return { value: batteryLabel(row.b), basis: 'source-snapshot', raw: row.b };
  const included = includedBattery(row.k);
  if (included) return { value: included, basis: 'included-contents-snapshot', raw: row.k };
  const manual = manualBattery(model);
  return { value: manual, basis: manual ? 'manual-firing-model' : 'unknown' };
}

module.exports = { batteryLabel, includedBattery, manualBattery, resolveBattery };
