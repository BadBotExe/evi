import { mountSmithApp } from '../module.js?v=f5e1f85c37';
import { resolveSmithRouteState } from './urlState.js?v=3523fe348b';

export { resolveSmithRouteState };

export async function mountSmithSection({ container, initialRouteState, onRouteChange } = {}) {
    return mountSmithApp({
        container,
        initialRouteState: initialRouteState ?? {},
        onRouteChange
    });
}
