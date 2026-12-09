/* eslint-env node */
'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const S = require('../scoring.js');

const page = (over) => Object.assign({
  hasPasswordField: false, protocol: 'https:', hostname: 'example.com',
  formActions: [], pageText: '', links: [],
}, over);

test('R1: password on http is +40, https is 0', () => {
  assert.equal(S.scoreInsecurePassword(true, 'http:').score, 40);
  assert.equal(S.scoreInsecurePassword(true, 'https:').score, 0);
  assert.equal(S.scoreInsecurePassword(false, 'http:').score, 0);
});

test('R2: cross-origin form +50 each, same-host and relative ignored', () => {
  const r = S.scoreCrossOriginForms(
    ['https://evil.com/x', 'https://example.com/ok', '', 'https://a.evil.org/y'], 'example.com');
  assert.equal(r.score, 100);
  assert.deepEqual(r.flagged, [0, 3]);
  assert.match(r.threats[0], /evil\.com/);
});

test('R2: invalid URL is skipped', () => {
  assert.equal(S.scoreCrossOriginForms(['http://[bad://'], 'example.com').score, 0);
});

test('R3: +20 per phrase, case-insensitive', () => {
  const r = S.scorePhrases('SECURITY ALERT: please Verify Your Identity');
  assert.equal(r.score, 40);
  assert.equal(r.threats.length, 2);
  assert.equal(S.scorePhrases('hello world').score, 0);
  assert.equal(S.scorePhrases('').score, 0);
});

test('R4: misleading link +30; matching link and short text ignored', () => {
  const r = S.scoreMisleadingLinks([
    { text: 'paypal.com', href: 'https://paypal.attacker.com/' },
    { text: 'paypal.com', href: 'https://www.paypal.com/' },
    { text: 'a.b', href: 'https://other.com/' },
    { text: 'no dot here', href: 'https://other.com/' },
    { text: 'x.com', href: 'not a url' },
  ]);
  assert.equal(r.score, 30);
  assert.deepEqual(r.flagged, [0]);
});

test('scorePage: SCORING.md example 2 (phishing, 80)', () => {
  const r = S.scorePage(page({
    protocol: 'http:', hasPasswordField: true, hostname: 'phish.example',
    pageText: 'Security alert: verify your identity now',
  }));
  assert.equal(r.score, 80);
  assert.equal(r.threats.length, 3);
});

test('scorePage: SCORING.md example 3 (checkout, 80)', () => {
  const r = S.scorePage(page({
    hostname: 'shop.evil',
    formActions: ['https://harvest.attacker.com/collect'],
    links: [{ text: 'paypal.com', href: 'https://paypal.attacker.com/' }],
  }));
  assert.equal(r.score, 80);
  assert.deepEqual(r.flaggedForms, [0]);
  assert.deepEqual(r.flaggedLinks, [0]);
});

test('scorePage: clean page is 0 and score is capped at 100', () => {
  assert.equal(S.scorePage(page()).score, 0);
  const r = S.scorePage(page({
    protocol: 'http:', hasPasswordField: true,
    formActions: ['https://a.com/', 'https://b.com/'],
    pageText: S.URGENCY_PHRASES.join(' '),
  }));
  assert.equal(r.score, 100);
});

test('severity thresholds match the popup', () => {
  assert.equal(S.severity(0), 'clean');
  assert.equal(S.severity(30), 'clean');
  assert.equal(S.severity(31), 'moderate');
  assert.equal(S.severity(69), 'moderate');
  assert.equal(S.severity(70), 'critical');
});
