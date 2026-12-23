import { mountCardsApp } from '../module.js?v=d82d6dcc9f';
import { resolveCardsRouteState } from './urlState.js?v=2dec42a3e8';

export { resolveCardsRouteState };

export async function mountCardsSection({ container, initialRouteState, onRouteChange } = {}) {
    return mountCardsApp({
        container,
        initialRouteState: initialRouteState ?? {},
        onRouteChange
    });
}
