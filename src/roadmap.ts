export function parseRoadmap(plan: string, specs: Record<string, string>) {
  return plan
    .split(/^## /m)
    .slice(1)
    .map((section) => {
      const header = section.match(/^(\d+)\. \[(.+?)\]\((.+?)\)/)
      if (!header) throw new Error('Phase sans spécification')
      const [, number, title, path] = header
      const spec = specs[path]
      if (!spec) throw new Error(path)
      const criteria = new Map(
        Array.from(spec.matchAll(/^### (P\d+-\d+) .*\n\n(.+)$/gm), (match) => [match[1], match[2]]),
      )
      const tasks = Array.from(
        section.matchAll(/^- \[([ x])\] (P\d+-\d+) (.+)$/gm),
        ([, status, id, name]) => ({ id, name, done: status === 'x', criterion: criteria.get(id) }),
      )
      return { number: number.padStart(2, '0'), title, goal: spec.split('\n')[2], tasks }
    })
}
