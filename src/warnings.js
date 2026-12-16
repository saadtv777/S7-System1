import { mkdirSync, readFileSync, writeFileSync, existsSync } from 'node:fs';

const FILE = 'data/warnings.json';
const data = existsSync(FILE) ? JSON.parse(readFileSync(FILE, 'utf8')) : {};

function save() {
  mkdirSync('data', { recursive: true });
  writeFileSync(FILE, JSON.stringify(data, null, 2));
}

const key = (guildId, userId) => `${guildId}:${userId}`;

export const getWarnings = (guildId, userId) => data[key(guildId, userId)] ?? [];

export function addWarning(guildId, userId, warning) {
  (data[key(guildId, userId)] ??= []).push(warning);
  save();
  return data[key(guildId, userId)].length;
}

export function clearWarnings(guildId, userId) {
  delete data[key(guildId, userId)];
  save();
}
