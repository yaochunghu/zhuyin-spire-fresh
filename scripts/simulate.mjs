import { createServer } from 'vite';
// Vite supplies the same TypeScript/JSON module loading used by the app; no extra runtime dependency.
const server = await createServer({ server: { middlewareMode: true }, appType: 'custom', logLevel: 'error' });
try {
  const { runSimulation } = await server.ssrLoadModule('/src/engine/simulation.ts');
  const started = performance.now();
  console.log(runSimulation());
  console.log(`Runtime: ${((performance.now() - started) / 1000).toFixed(1)} seconds.`);
} catch (error) {
  console.error(error);
  process.exitCode = 1;
} finally {
  await server.close();
}
