import { mkdirSync, readdirSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { buildHtmlReport, buildJUnitXml, runFeatures } from './gherkin-engine.mjs';

function walkFiles(dir, suffix) {
  const results = [];
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      results.push(...walkFiles(full, suffix));
    } else if (entry.isFile() && entry.name.endsWith(suffix)) {
      results.push(full);
    }
  }
  return results.sort();
}

const rootDir = process.cwd();
const layerArg = process.argv[2];
const allowedLayers = new Set(['backend', 'frontend']);

if (layerArg && !allowedLayers.has(layerArg)) {
  console.error(`Capa desconocida "${layerArg}". Usa: backend, frontend o sin argumentos.`);
  process.exit(1);
}

const featuresRoot = layerArg
  ? path.join(rootDir, 'pruebas-caja-negra', layerArg, 'features')
  : path.join(rootDir, 'pruebas-caja-negra');

const reportsDir = path.join(rootDir, 'reports');
mkdirSync(reportsDir, { recursive: true });

const stepFiles = walkFiles(featuresRoot, '.steps.mjs');
for (const stepFile of stepFiles) {
  await import(pathToFileURL(stepFile).href);
}

const featureFiles = walkFiles(featuresRoot, '.feature');
if (featureFiles.length === 0) {
  console.error(`No se encontraron archivos .feature en ${featuresRoot}`);
  process.exit(1);
}

const { cucumberReport, summary } = await runFeatures(featureFiles, rootDir);

for (const feature of cucumberReport) {
  console.log(`\n${feature.keyword}: ${feature.name} (${feature.uri})`);
  for (const scenario of feature.elements) {
    const passed = scenario.steps.every(s => s.result.status === 'passed');
    const icon = passed ? '✔' : '✖';
    const ms = (scenario.steps.reduce((acc, s) => acc + (s.result.duration || 0), 0) / 1e6).toFixed(2);
    console.log(`  ${icon} ${scenario.name} (${ms} ms)`);
    for (const step of scenario.steps) {
      if (step.result.status !== 'passed') {
        console.log(`      ✖ ${step.keyword}${step.name} [${step.result.status}]`);
        if (step.result.error_message) {
          console.log(`        ${step.result.error_message}`);
        }
      }
    }
  }
}

const prefix = layerArg ? `${layerArg}-` : '';
const jsonPath = path.join(reportsDir, `${prefix}cucumber-report.json`);
const junitPath = path.join(reportsDir, `${prefix}gherkin-junit.xml`);
const htmlPath = path.join(reportsDir, `${prefix}cucumber-report.html`);

writeFileSync(jsonPath, `${JSON.stringify(cucumberReport, null, 2)}\n`, 'utf8');
writeFileSync(junitPath, buildJUnitXml(cucumberReport), 'utf8');
writeFileSync(htmlPath, buildHtmlReport(cucumberReport, summary), 'utf8');

console.log(`\n--- Resumen Gherkin Caja Negra (BDD${layerArg ? ` · ${layerArg}` : ''}) ---`);
console.log(`Características: ${summary.features}`);
console.log(`Escenarios: ${summary.scenarios} (aprobados: ${summary.passedScenarios}, fallidos: ${summary.failedScenarios})`);
console.log(`Pasos: ${summary.steps} (aprobados: ${summary.passedSteps}, fallidos: ${summary.failedSteps}, omitidos: ${summary.skippedSteps}, sin definir: ${summary.undefinedSteps})`);
console.log(`Duración: ${summary.durationMs.toFixed(2)} ms`);
console.log('Reportes generados:');
console.log(`  - reports/${prefix}cucumber-report.json`);
console.log(`  - reports/${prefix}gherkin-junit.xml`);
console.log(`  - reports/${prefix}cucumber-report.html`);

if (summary.failedScenarios > 0) {
  process.exitCode = 1;
}
