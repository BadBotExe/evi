import { mountCardsApp } from '../module.js?v=d8612167fd';
import { resolveCardsRouteState } from './urlState.js?v=f10cab5577';

export { resolveCardsRouteState };

export async function mountCardsSection({ container, initialRouteState, onRouteChange } = {}) {
    return mountCardsApp({
        container,
        initialRouteState: initialRouteState ?? {},
        onRouteChange
    });
}
