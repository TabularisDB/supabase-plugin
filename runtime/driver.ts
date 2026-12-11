import {createInterface} from 'node:readline';
import {handleLine, type Handler} from './rpc.js';

const handlers = new Map<string, Handler>([
    ['initialize', async () => null],
    ['ping', async () => null],
    [
        'test_connection',
        async () => {
            throw new Error('Supabase connectivity is planned; see docs/IMPLEMENTATION_PLAN.md');
        },
    ],
]);

// Several saved connections share this process, so one slow request must not block the others.
const pending = new Set<Promise<void>>();
for await (const line of createInterface({input: process.stdin, crlfDelay: Infinity})) {
    if (pending.size >= 32) await Promise.race(pending);
    const task = handleLine(line, handlers).then((response) => {
        if (response) process.stdout.write(response);
    });
    pending.add(task);
    void task.finally(() => pending.delete(task));
}
await Promise.all(pending);
