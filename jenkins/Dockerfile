# Jenkins avec les outils du projet : Java 17, Maven, Node 22 et le client Docker.
FROM maven:3.9-eclipse-temurin-17 AS java17
FROM node:22 AS node
FROM docker:cli AS docker

FROM jenkins/jenkins:lts-jdk21
USER root
COPY --from=java17 /opt/java/openjdk /opt/java17
COPY --from=java17 /usr/share/maven /usr/share/maven
COPY --from=node /usr/local/bin/node /usr/local/bin/node
COPY --from=node /usr/local/lib/node_modules /usr/local/lib/node_modules
COPY --from=docker /usr/local/bin/docker /usr/local/bin/docker
COPY --from=docker /usr/local/libexec/docker/cli-plugins /usr/local/libexec/docker/cli-plugins
RUN ln -s /usr/share/maven/bin/mvn /usr/local/bin/mvn \
 && ln -s ../lib/node_modules/npm/bin/npm-cli.js /usr/local/bin/npm \
 && ln -s ../lib/node_modules/npm/bin/npx-cli.js /usr/local/bin/npx
USER jenkins
RUN jenkins-plugin-cli --plugins workflow-aggregator git junit timestamper pipeline-graph-view
# Cree le travail "santea" au premier demarrage
COPY creer-job.groovy /usr/share/jenkins/ref/init.groovy.d/creer-job.groovy
