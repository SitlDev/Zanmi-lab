import { test } from 'node:test';
import assert from 'node:assert/strict';
import { inAppBrowserWarning, micErrorMessage } from '../voice-access';

test('in-app browsers get an "open in Safari/Chrome" message', () => {
    const igIOS = 'Mozilla/5.0 (iPhone; CPU iPhone OS 17_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Mobile/15E148 Instagram 330.0.0';
    const tiktokAndroid = 'Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0 Mobile Safari/537.36 musical_ly_2023';
    const safari = 'Mozilla/5.0 (iPhone; CPU iPhone OS 17_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.5 Mobile/15E148 Safari/604.1';
    assert.match(inAppBrowserWarning(igIOS) || '', /Instagram.*Open in Safari/);
    assert.match(inAppBrowserWarning(tiktokAndroid) || '', /TikTok.*Open in Chrome/);
    assert.equal(inAppBrowserWarning(safari), null);
    assert.match(micErrorMessage({ name: 'NotAllowedError' }, igIOS), /Instagram/);
    assert.match(micErrorMessage({ name: 'NotAllowedError' }, tiktokAndroid.replace(' musical_ly_2023', '')), /lock icon/);
    assert.match(micErrorMessage({ name: 'NotAllowedError' }, safari), /Safari/);
});
