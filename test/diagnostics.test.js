import test from 'node:test';
import assert from 'node:assert/strict';
import {playbackGap} from '../src/diagnostics.js';
const a={resource:{},time:0,position:1000};
test('audio deficit',()=>assert.equal(playbackGap(a,{...a,time:5000,position:5800}),200));
test('normal playback',()=>assert.equal(playbackGap(a,{...a,time:5000,position:6000}),0));
test('ignore resource switch',()=>assert.equal(playbackGap(a,{...a,time:5000,resource:{}}),0));
