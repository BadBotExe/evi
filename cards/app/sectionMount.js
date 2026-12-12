import { mountCardsApp } from '../module.js?v=f145e72b3e';
import { resolveCardsRouteState } from './urlState.js?v=2dec42a3e8';

export { resolveCardsRouteState };

export async function mountCardsSection({ container, initialRouteState, onRouteChange } = {}) {
    return mountCardsApp({
        container,
        initialRouteState: initialRouteState ?? {},
        onRouteChange
    });
}
