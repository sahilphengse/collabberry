import { useSyncExternalStore } from 'react';

const never = () => () => {};
/** False until React runs in the browser. A form sent before that would reload the page and put what was typed in the address. */
export const useReady = () => useSyncExternalStore(never, () => true, () => false);
