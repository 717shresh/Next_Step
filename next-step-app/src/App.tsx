import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { CtlContext, useCtl } from './app/context';
import { useController } from './app/useController';
import { BottomNav, SideNav } from './app/Nav';
import { Overlays } from './app/Overlays';
import { TopBar } from './app/TopBar';
import { BuddyView } from './features/buddy/BuddyView';
import { FirstRun } from './features/onboarding/FirstRun';
import { ProfileView } from './features/profile/ProfileView';
import { ReviewView } from './features/review/ReviewView';
import { SessionView } from './features/session/SessionView';
import { TodayView } from './features/today/TodayView';
import { TasksView } from './features/tasks/TasksView';
import { AuthCallback } from './features/auth/SignIn';

export default function App() {
    return <BrowserRouter basename={import.meta.env.BASE_URL}><Root /></BrowserRouter>;
}

function Root() {
    const ctl = useController();
    return <CtlContext.Provider value={ctl}><Shell /></CtlContext.Provider>;
}

function Shell() {
    const { firstRun, screen, location } = useCtl();
    const authReturn = location.pathname.startsWith('/auth/');
    const showNav = screen === 'home' && !firstRun;
    return <div className={`app-frame ${showNav ? 'has-nav' : ''}`}>
        {showNav && <SideNav />}
        <main className={`app-shell ${screen === 'step' ? 'is-session' : ''}`}>
            {screen === 'home' && <TopBar />}
            <div className={`app-content ${screen === 'step' ? 'step-screen' : ''}`}>
                {authReturn ? <AuthCallback /> : firstRun && screen === 'home' ? <FirstRun /> : <Routes>
                    <Route path="/" element={<TodayView />} />
                    <Route path="/tasks" element={<TasksView />} />
                    <Route path="/buddy" element={<BuddyView />} />
                    <Route path="/review" element={<ReviewView />} />
                    <Route path="/profile" element={<ProfileView />} />
                    <Route path="/session/:id" element={<SessionView />} />
                    <Route path="*" element={<Navigate to="/" replace />} />
                </Routes>}
            </div>
            {showNav && <BottomNav />}
            <Overlays />
        </main>
    </div>;
}
