import { mountCardsApp } from '../module.js?v=0cb29203fa';
import { resolveCardsRouteState } from './urlState.js?v=758d231aeb';

export { resolveCardsRouteState };

export async function mountCardsSection({ container, initialRouteState, onRouteChange } = {}) {
    return mountCardsApp({
        container,
        initialRouteState: initialRouteState ?? {},
        onRouteChange
    });
}
