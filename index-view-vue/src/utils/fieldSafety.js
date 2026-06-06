/** 仅匹配 JSON 对象键名（全小写精确匹配），不扫描字符串内容 */
export const BANNED_JSON_KEYS = new Set([
  'p_home',
  'p_draw',
  'p_away',
  'probability',
  'implied_probability',
]);

/**
 * 递归遍历 JSON：只对 object 的 key 做禁止键检测。
 * @param {*} value
 * @param {string} path
 * @param {string[]} bucket
 */
export function collectBannedJsonKeyPaths(value, path, bucket) {
  if (Array.isArray(value)) {
    value.forEach((item, idx) => {
      collectBannedJsonKeyPaths(item, `${path}[${idx}]`, bucket);
    });
    return;
  }
  if (value && typeof value === 'object') {
    Object.keys(value).forEach((key) => {
      const keyPath = path ? `${path}.${key}` : key;
      const low = String(key).toLowerCase();
      if (BANNED_JSON_KEYS.has(low)) {
        bucket.push(keyPath);
      }
      collectBannedJsonKeyPaths(value[key], keyPath, bucket);
    });
  }
}

/**
 * @param {{ health?: object, matches?: object, detail?: object }} sources
 * @returns {string[]}
 */
export function recomputeBannedFieldPaths({ health, matches, detail }) {
  const bucket = [];
  if (health) collectBannedJsonKeyPaths(health, 'health', bucket);
  if (matches) collectBannedJsonKeyPaths(matches, 'matches', bucket);
  if (detail) collectBannedJsonKeyPaths(detail, 'detail', bucket);
  return Array.from(new Set(bucket)).sort();
}
