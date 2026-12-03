import { mountCardsApp } from '../module.js?v=1d6288bcac';
import { resolveCardsRouteState } from './urlState.js?v=758d231aeb';

export { resolveCardsRouteState };

export async function mountCardsSection({ container, initialRouteState, onRouteChange } = {}) {
    return mountCardsApp({
        container,
        initialRouteState: initialRouteState ?? {},
        onRouteChange
    });
}
