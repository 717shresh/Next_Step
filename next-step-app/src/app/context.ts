import { createContext, useContext } from 'react';
import type { Controller } from './useController';

export const CtlContext = createContext<Controller | null>(null);
export const useCtl = () => {
    const c = useContext(CtlContext);
    if (!c)
        throw new Error('useCtl must be used inside CtlContext');
    return c;
};
