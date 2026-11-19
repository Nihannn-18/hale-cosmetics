# The API as a container image. Built in two stages: a full JDK builds the jar with the Maven wrapper, then only the jar and a
# small Java runtime go into the image that runs. Settings are environment variables (see deploy/.env.example); nothing secret
# is in the image.

FROM eclipse-temurin:21-jdk AS build
WORKDIR /build
# The wrapper and the pom first, so the downloaded dependencies are cached until the pom changes.
COPY .mvn .mvn
COPY mvnw pom.xml ./
RUN ./mvnw -B -q dependency:go-offline
COPY src src
RUN ./mvnw -B -q -DskipTests package

FROM eclipse-temurin:21-jre
# curl is only for the health check below. The API runs as an ordinary user, and its product photos live in /data/uploads
# (a volume in the production compose).
RUN apt-get update \
 && apt-get install -y --no-install-recommends curl \
 && rm -rf /var/lib/apt/lists/* \
 && useradd --system --uid 10001 --home-dir /app hale \
 && mkdir -p /app /data/uploads \
 && chown hale /app /data/uploads
WORKDIR /app
COPY --from=build /build/target/backend-*.jar app.jar
USER hale
EXPOSE 8080
HEALTHCHECK --interval=15s --timeout=3s --start-period=90s --retries=5 \
  CMD curl -fs http://localhost:8080/actuator/health || exit 1
ENTRYPOINT ["java", "-XX:MaxRAMPercentage=75", "-jar", "app.jar"]
