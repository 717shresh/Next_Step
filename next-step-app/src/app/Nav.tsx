import { CalendarDays, Home, ListTodo, User, Users } from 'lucide-react';
import { NavLink } from 'react-router-dom';
import { headerLogoUrl } from '../lib/constants';
import { useCtl } from './context';

const items = [
    { to: '/', label: 'Today', icon: Home },
    { to: '/tasks', label: 'Tasks', icon: ListTodo },
    { to: '/buddy', label: 'Buddy', icon: Users },
    { to: '/review', label: 'Review', icon: CalendarDays },
];

/** Phone: fixed bar at the bottom. Hidden on tablet and laptop. */
export function BottomNav() {
    return <nav className="bottom-nav" aria-label="Main">{items.map(({ to, label, icon: Icon }) => <NavLink key={to} to={to} end className={({ isActive }) => isActive ? 'active' : ''}><Icon /><span>{label}</span></NavLink>)}</nav>;
}

/** Tablet and laptop: sidebar on the left. Hidden on phones. */
export function SideNav() {
    const { holdStart, holdEnd } = useCtl();
    return <aside className="side-nav" aria-label="Main">
        <button className="brand side-brand" onPointerDown={holdStart} onPointerUp={holdEnd} onPointerLeave={holdEnd} aria-label="Next Step logo"><img src={headerLogoUrl} alt="Next Step"/></button>
        {items.map(({ to, label, icon: Icon }) => <NavLink key={to} to={to} end className={({ isActive }) => isActive ? 'active' : ''}><Icon size={19}/><span>{label}</span></NavLink>)}
        <div className="spacer"/>
        <NavLink to="/profile" className={({ isActive }) => isActive ? 'active' : ''}><User size={19}/><span>Profile</span></NavLink>
    </aside>;
}
