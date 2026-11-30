import Constants from 'expo-constants';

const extra = (Constants.expoConfig?.extra || {}) as { zanmiUrl?: string };

/** The web app the store app loads. Override per build with app.json → expo.extra.zanmiUrl (e.g. the lab URL). */
export const ZANMI_URL = (extra.zanmiUrl || 'https://zanmi.app').replace(/\/+$/, '');

/** First screen inside the web app. */
export const START_PATH = '/app/chat';

export const APP_VERSION = Constants.expoConfig?.version || '1.0.0';

export const COLORS = {
    background: '#0f0a0a',
    text: '#faf6f0',
    muted: '#a89a90',
    accent: '#c4626a',
};
