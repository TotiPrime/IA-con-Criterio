pipeline {
    agent any

    options {
        skipDefaultCheckout()
        disableConcurrentBuilds()
        timestamps()
        timeout(time: 15, unit: 'MINUTES')
    }

    stages {
        stage('Descargar código') {
            steps {
                deleteDir()
                checkout scm
            }
        }
        stage('Verificar Node.js') {
            steps {
                script {
                    if (isUnix()) {
                        sh 'node --version'
                    } else {
                        bat 'node --version'
                    }
                }
            }
        }
        stage('Caja Negra - Backend') {
            steps {
                script {
                    if (isUnix()) {
                        sh 'node scripts/run-ci.mjs backend'
                    } else {
                        bat 'node scripts/run-ci.mjs backend'
                    }
                }
            }
        }
        stage('Caja Negra - Frontend') {
            steps {
                script {
                    if (isUnix()) {
                        sh 'node scripts/run-ci.mjs frontend'
                    } else {
                        bat 'node scripts/run-ci.mjs frontend'
                    }
                }
            }
        }
        stage('Caja Negra - Gherkin (BDD)') {
            steps {
                script {
                    if (isUnix()) {
                        sh 'node scripts/run-gherkin.mjs'
                    } else {
                        bat 'node scripts/run-gherkin.mjs'
                    }
                }
            }
        }
        stage('Cobertura y Análisis SonarQube') {
            steps {
                script {
                    if (isUnix()) {
                        sh 'node scripts/run-ci.mjs'
                    } else {
                        bat 'node scripts/run-ci.mjs'
                    }

                    def hasScanner = false
                    if (isUnix()) {
                        hasScanner = sh(script: 'command -v sonar-scanner >/dev/null 2>&1', returnStatus: true) == 0
                    } else {
                        hasScanner = bat(script: 'where sonar-scanner >nul 2>nul', returnStatus: true) == 0
                    }

                    if (hasScanner) {
                        try {
                            withSonarQubeEnv('SonarQube') {
                                if (isUnix()) {
                                    sh 'sonar-scanner'
                                } else {
                                    bat 'sonar-scanner'
                                }
                            }
                        } catch (Exception e) {
                            echo "Ejecutando sonar-scanner con sonar-project.properties (${e.message})"
                            if (isUnix()) {
                                sh 'sonar-scanner'
                            } else {
                                bat 'sonar-scanner'
                            }
                        }
                    } else {
                        echo 'sonar-scanner no encontrado en el PATH del agente; la cobertura LCOV quedó generada en reports/coverage/lcov.info para SonarQube.'
                    }
                }
            }
        }
    }

    post {
        always {
            script {
                junit allowEmptyResults: true, testResults: 'reports/*.xml'
                archiveArtifacts artifacts: 'reports/**/*', fingerprint: true
                if (fileExists('reports/cucumber-report.json')) {
                    try {
                        cucumber buildStatus: 'UNSTABLE',
                            fileIncludePattern: '**/cucumber-report.json',
                            jsonReportDirectory: 'reports',
                            sortingMethod: 'ALPHABETICAL'
                    } catch (NoSuchMethodError ignored) {
                        echo 'Plugin Cucumber Reports no instalado en Jenkins; los reportes JSON, JUnit XML y HTML quedaron archivados en reports/.'
                    }
                }
            }
        }
    }
}
