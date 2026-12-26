import { awayPlan } from './away.js';
import { plans, whatIf } from './planner.js';

onmessage = ({ data }) => {
  try {
    const players = new Map(data.players.map((p) => [p.id, p]));
    if (data.away) { postMessage({ job: data.job, away: data.away.map((way) => awayPlan({ ...data, ...way, players })) }); return; }
    if (data.moves) { postMessage({ job: data.job, trial: whatIf({ ...data, players }) }); return; }
    postMessage({ job: data.job, plans: plans({ ...data, players }).slice(0, 12) });
  } catch (error) { postMessage({ job: data.job, error: error.message }); }
};
