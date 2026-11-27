import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { test } from 'node:test';
import { inflateRawSync } from 'node:zlib';

const root = new URL('../', import.meta.url);
const schema = JSON.parse(await readFile(new URL('templates/schema.json', root), 'utf8'));
const display = await readFile(new URL('app/display.js', root), 'utf8');

function columnNumber(letters) {
  return [...letters].reduce((total, letter) => total * 26 + letter.charCodeAt(0) - 64, 0);
}

// Read entries from the central directory of a zip archive.
function unzip(bytes) {
  const files = new Map();
  let offset = bytes.lastIndexOf(Buffer.from([0x50, 0x4b, 0x05, 0x06]));
  const count = bytes.readUInt16LE(offset + 10);
  offset = bytes.readUInt32LE(offset + 16);
  for (let i = 0; i < count; i++) {
    const method = bytes.readUInt16LE(offset + 10);
    const size = bytes.readUInt32LE(offset + 20);
    const nameLength = bytes.readUInt16LE(offset + 28);
    const skip = bytes.readUInt16LE(offset + 30) + bytes.readUInt16LE(offset + 32);
    const local = bytes.readUInt32LE(offset + 42);
    const name = bytes.toString('utf8', offset + 46, offset + 46 + nameLength);
    const start = local + 30 + bytes.readUInt16LE(local + 26) + bytes.readUInt16LE(local + 28);
    const data = bytes.subarray(start, start + size);
    files.set(name, (method === 0 ? data : inflateRawSync(data)).toString('utf8'));
    offset += 46 + nameLength + skip;
  }
  return files;
}

test('the display reads every feed tab across the schema columns', () => {
  const feedTabs = schema.tabs.filter((tab) => tab.feedKey);
  const ranges = [...display.matchAll(/\{ name: '([^']+)', range: 'A1:([A-Z]+)', key: '([a-z]+)' \}/g)];
  assert.equal(ranges.length, feedTabs.length);
  for (const [, name, lastColumn, key] of ranges) {
    const tab = feedTabs.find((item) => item.sheet === name);
    assert.ok(tab, name + ' is in the schema');
    assert.equal(key, tab.feedKey);
    assert.equal(columnNumber(lastColumn), tab.columns.length, name + ' range width');
  }
});

test('the spreadsheet template has the schema headers and no data', async () => {
  const files = unzip(await readFile(new URL('templates/Dashboard Template.xlsx', root)));
  const names = [...files.get('xl/workbook.xml').matchAll(/<x:sheet name="([^"]+)"/g)].map((match) => match[1]);
  assert.deepEqual(names, schema.tabs.map((tab) => tab.sheet));
  names.forEach((name, index) => {
    const sheet = files.get('xl/worksheets/sheet' + (index + 1) + '.xml');
    const values = [...sheet.matchAll(/<x:v>([^<]*)<\/x:v>/g)].map((match) => match[1]);
    assert.deepEqual(values, schema.tabs[index].columns, name + ' headers');
  });
});

test('the example feed fits the schema', async () => {
  const feed = JSON.parse(await readFile(new URL('templates/feed.example.json', root), 'utf8'));
  assert.ok(!Number.isNaN(Date.parse(feed.asOf)));
  for (const tab of schema.tabs.filter((item) => item.feedKey)) {
    assert.ok(Array.isArray(feed[tab.feedKey]), tab.feedKey + ' is an array');
    for (const row of feed[tab.feedKey]) assert.ok(row.length <= tab.columns.length, tab.feedKey + ' row width');
  }
});
