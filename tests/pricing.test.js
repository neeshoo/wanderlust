const test = require('node:test');
const assert = require('node:assert/strict');
const { calculateBookingPricing, normalizeCategory, getAverageRating, escapeRegex } = require('../utils/constants');

test('two-night pricing includes cleaning, service fee and tax', () => {
  const result = calculateBookingPricing(1000, new Date('2026-12-01'), new Date('2026-12-03'));
  assert.deepEqual(result, { nights: 2, nightlyRate: 1000, basePrice: 2000, cleaningFee: 120, serviceFee: 160, taxes: 410, totalPrice: 2690 });
});

test('same-day pricing has no fees', () => {
  const result = calculateBookingPricing(1000, new Date('2026-12-01'), new Date('2026-12-01'));
  assert.equal(result.totalPrice, 0);
});

test('legacy categories are normalized', () => {
  assert.equal(normalizeCategory(' Artic '), 'arctic');
  assert.equal(normalizeCategory('trending'), 'all');
});

test('average rating ignores invalid entries', () => {
  assert.equal(getAverageRating([{rating: 4}, null, {rating: 5}]), 4.5);
  assert.equal(getAverageRating([]), null);
});

test('search escapes regular expression metacharacters', () => {
  assert.equal(new RegExp(escapeRegex('a+b')).test('a+b'), true);
  assert.equal(new RegExp(escapeRegex('a+b')).test('aaab'), false);
});
