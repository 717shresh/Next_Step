import { logoUrl } from '../../lib/constants';
import { useCtl } from '../../app/context';

export function FirstRun() {
    const { firstTasks, setFirstTasks, startWithTasks, startWithSamples } = useCtl();
    return <section className="first-run"><img src={logoUrl} alt="Next Step"/><h1>Start difficult work, one small action at a time.</h1><p>Next Step helps you begin or return to tasks that feel hard. Add a task below; we’ll suggest a short, manageable action instead of trying to finish everything at once.</p><div className="onboarding-steps"><span>1. Name a task</span><span>2. Choose a small chunk</span><span>3. Save a note when you pause</span></div><h2>What are your top three big tasks?</h2><p className="fine">The ones you keep putting off. You can add readings, links and notes after you start.</p>{[0, 1, 2].map(i => <input key={i} className="first-input" value={firstTasks[i]} onChange={e => setFirstTasks(v => v.map((x, j) => j === i ? e.target.value : x))} placeholder={['e.g. Finish the literature review', 'e.g. Study for the entrance exam', 'e.g. Reply to the client'][i]} aria-label={`Big task ${i + 1}`}/>)}<button className="primary full" disabled={!firstTasks.some(x => x.trim())} onClick={startWithTasks}>Create tasks and choose a next step</button><button className="text-link" onClick={startWithSamples}>Or explore with sample tasks</button></section>;
}
