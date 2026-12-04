/**
 * Cloudflare Workers Builds installs dependencies, then runs `npx wrangler preview`
 * with an empty build command (dashboard setting). That command uploads ./dist,
 * which only exists after node build.js. Run the generator during install when
 * WORKERS_CI=1, which Workers Builds sets. A normal npm install does nothing.
 */
if (process.env.WORKERS_CI === '1') {
  const { build } = await import('../build.js');
  await build();
}
