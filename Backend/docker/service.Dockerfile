# Image commune aux services Spring Boot autonomes (contexte : le dossier du service). Utilisee par compose.yaml.

# Etape 1 : compiler avec Maven
FROM maven:3.9-eclipse-temurin-17 AS build
WORKDIR /workspace
COPY pom.xml .
COPY src ./src
RUN --mount=type=cache,target=/root/.m2,sharing=locked mvn -B -DskipTests -Djava.version=17 package

# Etape 2 : garder seulement Java et le jar
FROM eclipse-temurin:17-jre
RUN useradd --create-home santea
WORKDIR /app
COPY --from=build /workspace/target/*.jar app.jar
USER santea
ENV SPRING_PROFILES_ACTIVE=docker
ENTRYPOINT ["java", "-jar", "app.jar"]
