import { startBufferAnimation } from '../../../system/RAFAnimationHelper.js';
import { callEffectOverlay, callEffectSize } from '../../../util/call-effect.js';

const EFFECT_MS = 500;
const EFFECT_Y = 16;

// A short-lived bordered box drawn as its own overlay. The caller owns the
// returned cancel function; natural completion invokes `done` once.
export function showEffect(cmd, text, done, duration = EFFECT_MS) {
    const { w, h } = callEffectSize(text);
    const x = Math.floor((80 - w) / 2);
    const { getCell } = callEffectOverlay(text);
    let start = null, complete = false;
    const manager = startBufferAnimation(cmd,
        getCell,
        ts => {
            if (start === null) start = ts;
            if (ts - start >= duration) { complete = true; return true; }
            return false;
        }, {
            x, y: EFFECT_Y, w, h,
            hideCursor: false, holdBusy: false,
            onCleanup: () => { if (complete) done?.(); },
        });
    return () => manager.stop();
}
