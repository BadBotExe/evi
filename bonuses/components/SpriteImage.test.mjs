import assert from 'node:assert/strict';
import { SpriteImage } from './SpriteImage.js';

assert.match(SpriteImage.template, /<img v-if="resolvedUrl && !failed" :src="resolvedUrl"/);
assert.equal(SpriteImage.computed.resolvedUrl.call({ image: '/items/images/gold.png' }), '/items/images/gold.png');
assert.equal(SpriteImage.computed.resolvedUrl.call({ fallbackSrc: 'fallback.png' }), 'fallback.png');

console.log('bonuses/components/SpriteImage.test.mjs passed');
