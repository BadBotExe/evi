import { mountCardsApp } from '../module.js?v=9d6c3fa1b1';
import { resolveCardsRouteState } from './urlState.js?v=f10cab5577';

export { resolveCardsRouteState };

export async function mountCardsSection({ container, initialRouteState, onRouteChange } = {}) {
    return mountCardsApp({
        container,
        initialRouteState: initialRouteState ?? {},
        onRouteChange
    });
}
