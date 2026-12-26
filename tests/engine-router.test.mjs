import test from 'node:test';
import assert from 'node:assert/strict';
import {inspectEngines} from '../engines/engine-router.mjs';

test('discovery does not switch working navigation', async () => {
  const state = await inspectEngines({obscura:{discover:async()=>({server:{name:'obscura-mcp'},tools:Array.from({length:38},()=>({}))})}});
  assert.equal(state.selectedEngine,'chrome');
  assert.equal(state.obscura.toolCount,38);
  assert.equal(state.obscura.navigationReady,false);
});

test('unavailable Obscura preserves Linux engine', async () => {
  const state = await inspectEngines({existingEngine:'firefox',obscura:{discover:async()=>{throw new Error('offline');}}});
  assert.equal(state.selectedEngine,'firefox');
  assert.equal(state.obscura.available,false);
});

test('reject unknown engine', async () => {
  await assert.rejects(inspectEngines({existingEngine:'unknown'}),/Unknown existing engine/);
});
