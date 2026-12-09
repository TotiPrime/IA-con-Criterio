import { mkdirSync, readdirSync, rmSync } from 'node:fs';
import { spawnSync } from 'node:child_process';
import path from 'node:path';

const layer = process.argv[2];
const allowedLayers = new Set(['backend', 'frontend']);

if (layer && !allowedLayers.has(layer)) {
  console.error(`Capa desconocida "${layer}". Usa: backend, frontend o sin argumentos.`);
  process.exit(1);
}

const major = Number(process.versions.node.split('.')[0]);
if (major < 22) {
  console.error('Instala Node.js 22 o superior en el agente de Jenkins.');
  process.exit(1);
}

const reportsDir = 'reports';
const coverageDir = path.join(reportsDir, 'coverage');
mkdirSync(coverageDir, { recursive: true });

const reportFile = layer ? `reports/junit-${layer}.xml` : 'reports/junit.xml';
const lcovFile = layer ? `reports/coverage/${layer}.lcov.info` : 'reports/coverage/lcov.info';
rmSync(reportFile, { force: true });
rmSync(lcovFile, { force: true });

const targetLayers = layer ? [layer] : ['backend', 'frontend'];
const testFiles = [];
for (const l of targetLayers) {
  const dir = path.join('pruebas-caja-negra', l, 'tests');
  const files = readdirSync(dir)
    .filter(name => name.endsWith('.test.mjs'))
    .sort()
    .map(name => path.join(dir, name));
  testFiles.push(...files);
}

if (testFiles.length === 0) {
  console.error('No se encontraron pruebas en pruebas-caja-negra/.');
  process.exit(1);
}

const run = spawnSync(
  process.execPath,
  [
    '--test',
    '--experimental-test-coverage',
    '--test-reporter=spec',
    '--test-reporter-destination=stdout',
    '--test-reporter=junit',
    `--test-reporter-destination=${reportFile}`,
    '--test-reporter=lcov',
    `--test-reporter-destination=${lcovFile}`,
    ...testFiles,
  ],
  { stdio: 'inherit' }
);

if (run.error) console.error(run.error.message);
process.exitCode = run.status ?? 1;
