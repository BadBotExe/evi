import { mountCardsApp } from '../module.js?v=9ad190abb8';
import { resolveCardsRouteState } from './urlState.js?v=758d231aeb';

export { resolveCardsRouteState };

export async function mountCardsSection({ container, initialRouteState, onRouteChange } = {}) {
    return mountCardsApp({
        container,
        initialRouteState: initialRouteState ?? {},
        onRouteChange
    });
}
