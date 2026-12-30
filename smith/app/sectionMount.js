import { mountSmithApp } from '../module.js?v=b17d0e3282';
import { resolveSmithRouteState } from './urlState.js?v=6d57a7eaf2';

export { resolveSmithRouteState };

export async function mountSmithSection({ container, initialRouteState, onRouteChange } = {}) {
    return mountSmithApp({
        container,
        initialRouteState: initialRouteState ?? {},
        onRouteChange
    });
}
