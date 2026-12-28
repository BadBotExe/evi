import { mountCardsApp } from '../module.js?v=c1a27cca36';
import { resolveCardsRouteState } from './urlState.js?v=2dec42a3e8';

export { resolveCardsRouteState };

export async function mountCardsSection({ container, initialRouteState, onRouteChange } = {}) {
    return mountCardsApp({
        container,
        initialRouteState: initialRouteState ?? {},
        onRouteChange
    });
}
