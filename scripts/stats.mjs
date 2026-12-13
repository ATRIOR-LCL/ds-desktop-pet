import { readFileSync } from 'node:fs'
const avg = (values) => values.reduce((a, b) => a + b, 0) / values.length
for (const mode of ['blank', 'idle', 'active', 'hidden']) {
  const rows = readFileSync('.checks/' + mode + '.jsonl', 'utf8')
    .trim()
    .split('\n')
    .map((x) => JSON.parse(x))
  const sums = (key) => rows.map((row) => row.processes.reduce((n, p) => n + p[key], 0))
  const cpu = sums('cpu'),
    rss = sums('rss').map((kib) => kib / 1024)
  const gpu = rows.map((row) => row.gpu).filter(Number.isFinite)
  const intervals = rows.flatMap((row) => row.frames).sort((a, b) => a - b)
  const sec = rows.at(-1).elapsed / 1000
  console.log(mode, {
    samples: rows.length,
    sec,
    cpu: avg(cpu).toFixed(3),
    memoryMiB: avg(rss).toFixed(1),
    maxMemoryMiB: Math.max(...rss).toFixed(1),
    deviceGPU: gpu.length ? avg(gpu).toFixed(1) : null,
    fps: (intervals.length / sec).toFixed(2),
    meanMs: intervals.length ? avg(intervals).toFixed(1) : null,
    p95Ms: intervals[Math.floor(intervals.length * 0.95)]?.toFixed(1)
  })
}
