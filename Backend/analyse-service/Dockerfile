# Image de analyse-service. Lancee avec tout le projet par backend/compose.yaml : docker compose up -d --build

# Etape 1 : compiler avec Maven
FROM maven:3.9-eclipse-temurin-17 AS build
WORKDIR /workspace
COPY pom.xml .
COPY src ./src
RUN --mount=type=cache,target=/root/.m2,sharing=locked mvn -B -DskipTests package

# Etape 2 : garder seulement Java et le jar
FROM eclipse-temurin:17-jre
RUN useradd --create-home santea
WORKDIR /app
COPY --from=build /workspace/target/*.jar app.jar
USER santea
ENV SPRING_PROFILES_ACTIVE=docker
EXPOSE 8087
ENTRYPOINT ["java", "-jar", "app.jar"]
