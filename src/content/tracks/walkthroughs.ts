// Walkthrough lessons: one design built up step by step in a single stepped diagram,
// with headline numbers that change as the design improves.
import { box, edge, lesson, people, q, step, store, type Lesson } from '../lesson';

const SOURCE = 'Common system-design interview practice; numbers are rounded estimates for play';

const STAT_LABELS = ['Redirect time', 'Store lookups', 'Short codes', 'Links kept'] as const;

/** Every step shows the same four numbers, in the same order. */
function stats(redirect: string, lookups: string, codes: string, links: string): [string, string][] {
  return [redirect, lookups, codes, links].map((value, i) => [STAT_LABELS[i], value]);
}

const clickers = (col: number, row: number, span = 1) => people('users', 'people clicking links', col, row, { span });

export const WALKTHROUGH_LESSONS: Lesson[] = [
  lesson({
    id: 'url-shortener-walkthrough',
    title: 'Design a URL shortener, step by step',
    summary: 'Twelve steps from “people click links” to a design that survives viral links, spam and growth.',
    paragraphs: [
      'This lesson builds a URL shortener the way a good interview answer does: clarify the brief, estimate the scale, sketch the API, start simple, then fix one bottleneck at a time. Step through the diagram; the numbers above it change as the design improves.',
      'The shape of the load decides almost everything. Links are created rarely and read constantly — about a hundred redirects for every new link — and a few links go viral. That is why the design spends its effort on the read path: a cache in front of the store, stateless servers behind a load balancer, and analytics moved off the redirect entirely.',
      'Short codes come from unique numeric ids encoded in base62, handed out in blocks so servers never coordinate per request. Scramble the ids before encoding, or codes become sequential and anyone can walk through every link you store.',
    ],
    requirements: [
      'Shorten a long URL to a 7-character code',
      'Redirect a click in under 50 ms',
      '100 M new links a month',
      'About 100 reads for every write',
      'Count clicks per link',
      'Links can expire',
      'Stay up when a server dies',
    ],
    states: [
      step({
        name: 'The brief',
        readout: 'People click short links and sho.rt must send each one to its long URL. Everything between them is still to be designed.',
        cols: 3,
        nodes: [clickers(0, 0), box('svc', 'sho.rt', 2, 0, { sub: 'to be designed', tone: 'info' })],
        edges: [edge('users', 'svc', { label: 'click' })],
        stats: stats('?', '?', '?', '?'),
      }),
      step({
        name: 'Estimate the scale',
        readout: '100 M links a month is ~40 writes/s. At 100 reads per write that is ~4,000 redirects/s, ~12,000 at peak. Five years of links: ~6 billion rows, ~3 TB.',
        cols: 3,
        nodes: [clickers(0, 0), box('svc', 'sho.rt', 2, 0, { sub: '100 reads : 1 write', tone: 'info' })],
        edges: [edge('users', 'svc', { label: '12k/s peak' })],
        stats: stats('< 50 ms goal', '12k/s peak', '40 new/s', '6 B · 3 TB'),
      }),
      step({
        name: 'The API',
        readout: 'Two calls. POST /links takes a long URL and returns a code. GET /{code} answers with a redirect: status 301 or 302 and a Location header.',
        cols: 3,
        nodes: [
          people('creators', 'link creators', 0, 0),
          box('svc', 'sho.rt', 2, 0, { sub: 'API', tone: 'info' }),
          clickers(0, 1),
          box('target', 'Long URL', 2, 1, { sub: 'the real page', tone: 'good' }),
        ],
        edges: [
          edge('creators', 'svc', { label: 'POST /links', tone: 'info' }),
          edge('users', 'svc', { label: 'GET /abc123' }),
          edge('svc', 'target', { label: '302 Location', tone: 'good' }),
        ],
        stats: stats('< 50 ms goal', '12k/s peak', '40 new/s', '6 B · 3 TB'),
      }),
      step({
        name: 'Start simple',
        readout: 'One app server and one database: each click is one indexed lookup by code. It works — but at 12,000 lookups/s both boxes are single points of failure.',
        cols: 3,
        nodes: [clickers(0, 0), box('app', 'App server', 1, 0, { sub: 'one box', tone: 'warn' }), store('db', 'Links DB', 2, 0, { sub: 'code → URL', tone: 'warn' })],
        edges: [edge('users', 'app'), edge('app', 'db', { label: 'lookup' })],
        stats: stats('~20 ms', '12k/s, 1 DB', '40 new/s', '6 B · 3 TB'),
      }),
      step({
        name: 'Short codes',
        readout: 'Encode a unique numeric id in base62 (0–9, a–z, A–Z). Seven characters give 62⁷ ≈ 3.5 trillion codes; 6 billion links use under 0.2% of them.',
        cols: 3,
        nodes: [
          box('app', 'App server', 0, 0),
          box('enc', 'Encoder', 1, 0, { sub: 'base62(id)', tone: 'info' }),
          store('db', 'Links DB', 2, 0, { sub: 'code → URL' }),
          box('code', 'id 125 → "21"', 1, 1, { sub: '7 chars ≈ 3.5 T', tone: 'good' }),
        ],
        edges: [edge('app', 'enc', { label: 'id' }), edge('enc', 'db', { label: 'insert', tone: 'info' }), edge('enc', 'code', { dashed: true, tone: 'good' })],
        stats: stats('~20 ms', '12k/s, 1 DB', '62⁷ ≈ 3.5 T', '6 B · 3 TB'),
      }),
      step({
        name: 'Unique ids',
        readout: 'Hashing the URL and keeping 7 characters collides; one global counter is a bottleneck. Instead a coordinator hands each server a block of a million ids; a crash only wastes the rest of a block.',
        cols: 3,
        nodes: [
          box('ranges', 'ID ranges', 1, 0, { sub: 'hands out blocks', tone: 'info' }),
          box('a1', 'App 1', 0, 1, { sub: 'ids 0–1M', tone: 'good' }),
          box('a2', 'App 2', 1, 1, { sub: 'ids 1M–2M', tone: 'good' }),
          box('a3', 'App 3', 2, 1, { sub: 'ids 2M–3M', tone: 'good' }),
        ],
        edges: [edge('ranges', 'a1', { tone: 'info', dashed: true }), edge('ranges', 'a2', { tone: 'info', dashed: true }), edge('ranges', 'a3', { tone: 'info', dashed: true })],
        stats: stats('~20 ms', '12k/s, 1 DB', 'unique ids', '6 B · 3 TB'),
      }),
      step({
        name: '301 or 302',
        readout: '301 (permanent) lets the browser skip sho.rt on repeat clicks: less load, but those clicks are never counted. 302 (temporary) brings every click back. Most shorteners choose 302.',
        cols: 3,
        nodes: [
          people('browser', 'browser', 0, 0),
          box('svc', 'sho.rt', 2, 0, { sub: 'answers 302', tone: 'info' }),
          box('bcache', 'Browser cache', 0, 1, { sub: 'only keeps 301s', tone: 'muted' }),
          store('clicks', 'Click log', 2, 1, { sub: 'sees every 302', tone: 'good' }),
        ],
        edges: [edge('browser', 'svc', { label: 'every click' }), edge('svc', 'clicks', { label: 'count', tone: 'info' }), edge('browser', 'bcache', { dashed: true })],
        stats: stats('~20 ms', '12k/s, 1 DB', 'unique ids', '6 B · 3 TB'),
      }),
      step({
        name: 'Add a cache',
        readout: 'Reads dominate and a few links go viral, so a cache of hot codes answers ~90% of clicks from memory. Only misses reach the database, and the result is cached on the way back.',
        cols: 3,
        nodes: [
          clickers(0, 0),
          box('app', 'App server', 1, 0),
          box('cache', 'Cache', 2, 0, { sub: '~90% hits', tone: 'good' }),
          store('db', 'Links DB', 1, 1, { sub: 'misses only' }),
        ],
        edges: [edge('users', 'app'), edge('app', 'cache', { label: 'get', tone: 'good' }), edge('app', 'db', { tone: 'warn' })],
        stats: stats('~2 ms (hit)', '1.2k/s to DB', 'unique ids', '6 B · 3 TB'),
      }),
      step({
        name: 'Scale out',
        readout: 'App servers keep no state, so a load balancer spreads clicks over as many as needed and skips a dead one. Replicas absorb cache misses; shard by code when one primary runs out of disk.',
        cols: 4,
        nodes: [
          clickers(1, 0, 2),
          box('lb', 'Load balancer', 1, 1, { span: 2, sub: 'skips dead servers', tone: 'info' }),
          box('a1', 'App', 0, 2, { sub: 'stateless', tone: 'good' }),
          box('a2', 'App', 1, 2, { sub: 'stateless', tone: 'good' }),
          box('a3', 'App', 2, 2, { sub: 'stateless', tone: 'good' }),
          box('cache', 'Cache', 3, 2, { sub: 'hot codes', tone: 'good' }),
          store('db', 'Links DB', 1, 3, { span: 2, sub: 'primary + 2 replicas' }),
        ],
        edges: [edge('users', 'lb'), edge('lb', 'a1'), edge('lb', 'a2'), edge('lb', 'a3'), edge('a3', 'cache', { tone: 'good' }), edge('a2', 'db', { label: 'miss', tone: 'warn' })],
        stats: stats('2–15 ms', '1.2k/s spread', 'unique ids', '6 B sharded'),
      }),
      step({
        name: 'Click analytics',
        readout: 'Each redirect drops a click event (code, time, country, referrer) on a queue and answers at once. Workers aggregate in the background, so a slow analytics store never slows a redirect.',
        cols: 3,
        nodes: [
          clickers(0, 0),
          box('app', 'App servers', 1, 0),
          box('cache', 'Cache', 2, 0, { tone: 'good' }),
          box('queue', 'Queue', 1, 1, { sub: 'click events', tone: 'info' }),
          box('workers', 'Workers', 1, 2, { sub: 'count per link', tone: 'info' }),
          store('stats', 'Analytics', 2, 2, { sub: 'clicks per day' }),
        ],
        edges: [
          edge('users', 'app'),
          edge('app', 'cache', { tone: 'good' }),
          edge('app', 'queue', { label: 'click', tone: 'info' }),
          edge('queue', 'workers', { tone: 'info', dashed: true }),
          edge('workers', 'stats', { tone: 'info' }),
        ],
        stats: stats('~2 ms', '1.2k/s spread', 'unique ids', '+ clicks'),
      }),
      step({
        name: 'Abuse',
        readout: 'Spammers hide phishing behind short links and bots walk through codes. Rate-limit by IP and account, reject what exceeds it, check new URLs against a blocklist, and scramble ids so codes are not sequential.',
        cols: 3,
        nodes: [
          clickers(0, 0),
          box('limit', 'Rate limiter', 1, 0, { sub: 'per IP / account', tone: 'warn' }),
          box('app', 'App servers', 2, 0),
          people('bots', 'spam bots', 0, 1, { tone: 'abuse' }),
          box('reject', 'Rejected', 1, 1, { sub: '429 Too Many', tone: 'bad' }),
          box('check', 'URL check', 2, 1, { sub: 'blocklist', tone: 'warn' }),
        ],
        edges: [
          edge('users', 'limit'),
          edge('bots', 'limit', { tone: 'abuse' }),
          edge('limit', 'app'),
          edge('limit', 'reject', { tone: 'bad' }),
          edge('app', 'check', { label: 'new links', dashed: true, tone: 'warn' }),
        ],
        stats: stats('~2 ms', '1.2k/s spread', 'scrambled', 'spam blocked'),
      }),
      step({
        name: 'The full design',
        readout: 'Clicks pass the load balancer and rate limiter to stateless servers; the cache answers most of them, a sharded store the rest. Ids come in blocks, clicks go to a queue, and expired links are removed by a nightly sweep.',
        cols: 4,
        nodes: [
          clickers(0, 0, 2),
          people('creators', 'link creators', 2, 0, { span: 2 }),
          box('lb', 'LB + rate limit', 1, 1, { span: 2, tone: 'info' }),
          box('cache', 'Cache', 0, 2, { sub: '~90% hits', tone: 'good' }),
          box('app', 'App servers', 1, 2, { span: 2, sub: 'stateless × N', tone: 'good' }),
          box('ranges', 'ID ranges', 3, 2, { tone: 'info' }),
          store('db', 'Links DB', 1, 3, { span: 2, sub: 'sharded by code · TTL sweep' }),
          box('queue', 'Click queue', 3, 3, { tone: 'info' }),
        ],
        edges: [
          edge('users', 'lb'),
          edge('creators', 'lb', { tone: 'info' }),
          edge('lb', 'app'),
          edge('app', 'cache', { tone: 'good' }),
          edge('ranges', 'app', { tone: 'info', dashed: true }),
          edge('app', 'db', { tone: 'warn' }),
          edge('app', 'queue', { tone: 'info' }),
        ],
        stats: stats('2–15 ms', '1.2k/s to DB', '7 chars', '6 B + expiry'),
      }),
    ],
    card: {
      points: [
        'Estimate first: ~40 writes/s, ~12k redirects/s at peak, ~6 B links (3 TB) over five years.',
        'Codes: unique ids in base62; 7 characters ≈ 3.5 trillion codes. Hand out id blocks; scramble ids.',
        'Read path: cache hot codes, stateless servers behind a load balancer, replicas, shard by code.',
        '302 keeps every click countable; send click events to a queue, never block the redirect.',
      ],
      insight: 'The design is shaped by the read/write ratio. Spend complexity on the 100× read path and keep the write path boring — and keep analytics and abuse checks off the redirect’s critical path.',
      source: SOURCE,
    },
    quiz: [
      q('100 M new links a month at 100 reads per write is roughly how many redirects per second on average?', ['40', '400', '4,000', '400,000'], 2, '100 M / 2.6 M seconds ≈ 40 writes/s; ×100 ≈ 4,000 reads/s.'),
      q('Why do most shorteners answer with 302 rather than 301?', ['302 is faster', 'Browsers cache 301s, so repeat clicks never reach the service and cannot be counted', '301 is deprecated', '302 uses less bandwidth'], 1, 'A cached 301 is cheaper for you but invisible to your analytics.'),
      q('What is the risk of encoding sequential ids directly?', ['Codes get longer', 'Collisions', 'Anyone can enumerate every stored link', 'Base62 cannot encode them'], 2, 'Sequential codes can be walked; scramble ids or add random characters.'),
    ],
  }),
];
