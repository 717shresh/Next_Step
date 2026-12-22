import type { ReactNode } from 'react';
import { Lightbulb, X } from 'lucide-react';
import { useCtl } from '../app/context';

/** A one-time tip. Shown until the person closes it, then never again. */
export function Tip({ id, children }: { id: string; children: ReactNode }) {
    const { tipSeen, dismissTip } = useCtl();
    if (tipSeen(id))
        return null;
    return <div className="tip" role="note"><Lightbulb size={16} aria-hidden="true"/><div className="grow">{children}</div><button className="tip-close" aria-label="Got it, hide this tip" onClick={() => dismissTip(id)}><X size={15}/></button></div>;
}
