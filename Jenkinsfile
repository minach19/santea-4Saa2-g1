// Chaine Jenkins de SANTEA : tests, compilation du site, images Docker.
// Lancement automatique : Jenkins regarde la branche main toutes les 2 minutes et demarre s'il y a un nouveau commit.
// (GitHub ne peut pas prevenir un Jenkins installe sur un PC : c'est donc Jenkins qui va voir.)
def services = [
    'analyse-service', 'appointment-service', 'appointment-equipe-service', 'coaching-service',
    'nutrition-plans-service', 'pharmacy-stock-service', 'sante-equipe-service', 'sante-quotidienne-service',
    'user-service', 'user-equipe-service'
]

pipeline {
    agent any

    triggers { pollSCM('H/2 * * * *') }

    options {
        disableConcurrentBuilds()
        timeout(time: 5, unit: 'HOURS')   // le premier passage telecharge tout
        buildDiscarder(logRotator(numToKeepStr: '10'))
        timestamps()
    }

    environment {
        JAVA_HOME = '/opt/java17'
        JAVA_TOOL_OPTIONS = '-Xmx512m'
        NODE_OPTIONS = '--max-old-space-size=1200'
        IMAGE_PREFIX = 'santea-jenkins'
        IMAGE_TAG = 'latest'
        COMPOSE_PARALLEL_LIMIT = '1'
    }

    stages {
        stage('Tests des services') {
            steps {
                script {
                    services.each { service ->
                        stage(service) {
                            // Un service en echec n'empeche pas de tester les autres, mais la chaine s'arrete ensuite
                            catchError(buildResult: 'FAILURE', stageResult: 'FAILURE') {
                                dir("Backend/${service}") {
                                    sh 'bash ../../.github/scripts/reessayer.sh mvn -B -ntp -Djava.version=17 test-compile'
                                    sh 'mvn -B -ntp -Djava.version=17 "-Dtest=!*ApplicationTests" -Dsurefire.failIfNoSpecifiedTests=false test'
                                }
                            }
                        }
                    }
                    if (currentBuild.currentResult != 'SUCCESS') { error 'Au moins un service a des tests en echec.' }
                }
            }
        }

        stage('Tests des modules communs') {
            steps {
                dir('Backend') {
                    sh '''
                        set -e
                        r="bash ../.github/scripts/reessayer.sh"
                        $r mvn -B -ntp -N -f docs-equipe/pom.xml install
                        for module in common-events common-model common-security; do
                          $r mvn -B -ntp -f "$module/pom.xml" -DskipTests -Dmaven.compiler.parameters=true install
                          mvn -B -ntp -f "$module/pom.xml" -Dmaven.compiler.parameters=true install
                        done
                        for service in api-gateway pharmacy-service; do
                          $r mvn -B -ntp -f "$service/pom.xml" -Dmaven.compiler.parameters=true test-compile
                          mvn -B -ntp -f "$service/pom.xml" -Dmaven.compiler.parameters=true "-Dtest=!*ApplicationTests" -Dsurefire.failIfNoSpecifiedTests=false test
                        done
                    '''
                }
            }
        }

        stage('Site Angular') {
            steps {
                dir('Frontend/analyses-frontend') {
                    sh 'bash ../../.github/scripts/reessayer.sh npm ci --no-audit --no-fund'
                    sh 'npx ng build --progress=false'
                }
            }
        }

        // Les images s'appellent santea-jenkins/<service> : elles ne remplacent pas celles de l'application en marche.
        stage('Images Docker') {
            steps {
                dir('Backend') {
                    sh '''
                        set -e
                        cp .env.example .env
                        export COMPOSE_FILE=compose.yaml:compose.images.yaml
                        for image in $(docker compose config --images | grep "^$IMAGE_PREFIX/" | sort); do
                          service=${image#$IMAGE_PREFIX/}; service=${service%:*}
                          ancienne=$(docker image inspect -f '{{.Id}}' "$image" 2>/dev/null || true)
                          bash ../.github/scripts/reessayer.sh docker compose build "$service"
                          nouvelle=$(docker image inspect -f '{{.Id}}' "$image")
                          # L'image remplacee est supprimee pour ne pas remplir le disque
                          if [ -n "$ancienne" ] && [ "$ancienne" != "$nouvelle" ]; then docker rmi "$ancienne" >/dev/null 2>&1 || true; fi
                        done
                    '''
                }
            }
        }
    }

    post {
        always { junit allowEmptyResults: true, testResults: 'Backend/*/target/surefire-reports/*.xml' }
        success { echo 'SANTEA : tests reussis, site compile et images Docker construites.' }
        failure { echo 'SANTEA : la chaine a echoue, voir la premiere etape en rouge.' }
    }
}
