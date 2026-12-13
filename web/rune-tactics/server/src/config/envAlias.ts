const warned = new Set<string>();

export function envAlias(name: string, legacy: string, env: NodeJS.ProcessEnv = process.env): string | undefined {
  if (env[name] !== undefined) return env[name];
  if (env[legacy] !== undefined && !warned.has(legacy)) {
    warned.add(legacy);
    console.warn(`[env] ${legacy} is deprecated; use ${name}.`);
  }
  return env[legacy];
}
