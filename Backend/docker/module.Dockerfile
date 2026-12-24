# Image des modules qui dependent du POM parent de l'equipe (docs-equipe) et des modules common-*. Contexte : backend.
# Argument SERVICE : api-gateway ou pharmacy-service.

# Etape 1 : installer le parent et les modules communs, puis compiler le service
FROM maven:3.9-eclipse-temurin-17 AS build
ARG SERVICE
WORKDIR /workspace
COPY docs-equipe/pom.xml docs-equipe/
COPY common-events common-events
COPY common-model common-model
COPY common-security common-security
COPY ${SERVICE} ${SERVICE}
RUN --mount=type=cache,target=/root/.m2,sharing=locked \
    mvn -B -N -f docs-equipe/pom.xml install && \
    for m in common-events common-model common-security; do mvn -B -f $m/pom.xml -DskipTests -Dmaven.compiler.parameters=true install || exit 1; done && \
    mvn -B -f ${SERVICE}/pom.xml -DskipTests -Dmaven.compiler.parameters=true package && \
    cp ${SERVICE}/target/${SERVICE}-*.jar /workspace/app.jar

# Etape 2 : garder seulement Java et le jar
FROM eclipse-temurin:17-jre
RUN useradd --create-home santea
WORKDIR /app
COPY --from=build /workspace/app.jar app.jar
USER santea
ENV SPRING_PROFILES_ACTIVE=docker
ENTRYPOINT ["java", "-jar", "app.jar"]
