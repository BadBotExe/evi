import { mountCardsApp } from '../module.js?v=3b8ae03ce3';
import { resolveCardsRouteState } from './urlState.js?v=2dec42a3e8';

export { resolveCardsRouteState };

export async function mountCardsSection({ container, initialRouteState, onRouteChange } = {}) {
    return mountCardsApp({
        container,
        initialRouteState: initialRouteState ?? {},
        onRouteChange
    });
}
