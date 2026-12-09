# IA con Criterio — Backend y Frontend Separados + Pruebas de Caja Negra + SonarQube

Proyecto académico para UNIFRANZ organizado en **2 subproyectos independientes** (`proyecto-backend/` y `proyecto-frontend/`) y una **suite de pruebas de caja negra completamente separada** (`pruebas-caja-negra/`), con integración continua en **Jenkins** (JUnit + Gherkin/Cucumber) y análisis de calidad en **SonarQube**.

## 1. Proyectos independientes

- `proyecto-backend/`: API REST en Node.js (`src/server.mjs`), lógica de reglas (`knowledge.mjs`), juegos (`games.mjs`), registros (`registros.mjs`), `package.json` y `sonar-project.properties`.
- `proyecto-frontend/`: Servidor web (`src/web-server.mjs`), interfaz web (`web/`), extensión Chrome (`extension/`), `package.json` y `sonar-project.properties`.

## 2. Pruebas de Caja Negra (`pruebas-caja-negra/`)

Ninguna prueba importa funciones internas de `src/`. Cada suite levanta el proyecto correspondiente como proceso externo y valida únicamente **entradas y salidas por interfaz pública** (HTTP/JSON/HTML/CSS y mensajes de extensión):

- `pruebas-caja-negra/backend/`: `tests/backend-blackbox.test.mjs` + `features/backend_caja_negra.feature`
- `pruebas-caja-negra/frontend/`: `tests/frontend-blackbox.test.mjs` + `features/frontend_caja_negra.feature`

## 3. Comandos de ejecución (Node.js 22+)

```bash
# Levantar cada proyecto por separado
npm --prefix proyecto-backend start
npm --prefix proyecto-frontend start

# Ejecutar pruebas de caja negra por capa (generan JUnit XML + cobertura LCOV)
node scripts/run-ci.mjs backend
node scripts/run-ci.mjs frontend

# Ejecutar pruebas Gherkin BDD de caja negra (generan Cucumber JSON, JUnit XML y HTML)
node scripts/run-gherkin.mjs
```

## 4. SonarQube y Jenkins

- El archivo raíz `sonar-project.properties` analiza Backend y Frontend juntos con cobertura LCOV en `reports/coverage/lcov.info` (también cada subproyecto incluye su propio `sonar-project.properties`).
- El `Jenkinsfile` ejecuta: Descargar código, Verificar Node.js, Caja Negra - Backend, Caja Negra - Frontend, Caja Negra - Gherkin (BDD) y Cobertura y Análisis SonarQube.
