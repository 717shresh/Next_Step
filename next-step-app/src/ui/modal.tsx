import { X } from 'lucide-react';

// Bottom sheet / dialog used across the app.
export const modal = (title: string, body: any, close: () => void, cls = '') => <div className="overlay" onMouseDown={e => {
            if (e.target === e.currentTarget)
                close();
        }}><section className={`sheet ${cls}`}><div className="sheet-head"><h2>{title}</h2><button className="icon-btn" onClick={close} aria-label="Close"><X /></button></div>{body}</section></div>;
