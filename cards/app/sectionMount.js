import { mountCardsApp } from '../module.js?v=2297cb31d6';
import { resolveCardsRouteState } from './urlState.js?v=f10cab5577';

export { resolveCardsRouteState };

export async function mountCardsSection({ container, initialRouteState, onRouteChange } = {}) {
    return mountCardsApp({
        container,
        initialRouteState: initialRouteState ?? {},
        onRouteChange
    });
}
