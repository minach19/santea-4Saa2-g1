package org.example.coaching.messaging;

import org.example.coaching.config.RabbitMQConfig;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.Timeout;
import org.junit.jupiter.api.extension.ExtendWith;
import org.springframework.beans.factory.config.BeanPostProcessor;
import org.springframework.boot.autoconfigure.AutoConfigurations;
import org.springframework.boot.jackson.autoconfigure.JacksonAutoConfiguration;
import org.springframework.boot.rabbitmq.autoconfigure.RabbitAutoConfiguration;
import org.springframework.boot.test.context.ConfigDataApplicationContextInitializer;
import org.springframework.boot.test.context.runner.ApplicationContextRunner;
import org.springframework.boot.test.system.CapturedOutput;
import org.springframework.boot.test.system.OutputCaptureExtension;
import org.springframework.context.ApplicationContext;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.scheduling.concurrent.ThreadPoolTaskExecutor;
import org.springframework.transaction.annotation.EnableTransactionManagement;
import org.springframework.transaction.support.TransactionTemplate;

import java.io.IOException;
import java.net.InetAddress;
import java.net.ServerSocket;
import java.time.Duration;
import java.util.concurrent.TimeUnit;

import static org.assertj.core.api.Assertions.assertThat;
import static org.awaitility.Awaitility.await;

/** Vrai client RabbitMQ face a un broker arrete ou muet : la creation d'un programme n'attend jamais. */
@ExtendWith(OutputCaptureExtension.class)
@Timeout(value = 90, unit = TimeUnit.SECONDS)
class PanneRabbitTest {

    @Configuration
    @EnableTransactionManagement
    static class Config {
        @Bean
        TransactionFactice transactionManager() {
            return new TransactionFactice();
        }

        /** Fermeture rapide du test : n'attend pas la fin des envois (10 s dans l'application). */
        @Bean
        static BeanPostProcessor arretRapide() {
            return new BeanPostProcessor() {
                @Override
                public Object postProcessBeforeInitialization(Object bean, String nom) {
                    if (bean instanceof ThreadPoolTaskExecutor executor) {
                        executor.setWaitForTasksToCompleteOnShutdown(false);
                        executor.setAwaitTerminationSeconds(0);
                    }
                    return bean;
                }
            };
        }
    }

    @Test
    void brokerArrete(CapturedOutput journal) throws IOException {
        int port;
        try (ServerSocket libre = new ServerSocket(0, 1, InetAddress.getLoopbackAddress())) {
            port = libre.getLocalPort();
        }
        contexte(port).run(c -> {
            assertThat(c).hasNotFailed(); // demarrage normal, ecoute de la queue comprise
            assertThat(creer(c, 1)).isLessThan(Duration.ofSeconds(1));
            await().atMost(Duration.ofSeconds(30)).untilAsserted(() ->
                    assertThat(journal).contains("Evenement non confirme par RabbitMQ"));
        });
    }

    @Test
    void brokerMuetEtRafale(CapturedOutput journal) throws IOException {
        // Accepte la connexion mais ne repond jamais
        try (ServerSocket muet = new ServerSocket(0, 50, InetAddress.getLoopbackAddress())) {
            contexte(muet.getLocalPort())
                    .withPropertyValues("spring.rabbitmq.listener.simple.auto-startup=false")
                    .run(c -> {
                        assertThat(c).hasNotFailed();
                        assertThat(creer(c, 300)).isLessThan(Duration.ofSeconds(2));
                        // 1 envoi en cours + 100 en attente ; les autres sont abandonnes sans bloquer
                        assertThat(journal.getOut().split("trop d'envois en attente", -1).length - 1)
                                .isBetween(198, 200);
                    });
        }
    }

    private static ApplicationContextRunner contexte(int port) {
        return new ApplicationContextRunner()
                .withInitializer(new ConfigDataApplicationContextInitializer())
                .withConfiguration(AutoConfigurations.of(JacksonAutoConfiguration.class, RabbitAutoConfiguration.class))
                .withUserConfiguration(Config.class, RabbitMQConfig.class,
                        CoachingEventPublisher.class, NutritionEventConsumer.class)
                .withPropertyValues("coaching.rabbitmq.enabled=true",
                        "spring.rabbitmq.host=127.0.0.1", "spring.rabbitmq.port=" + port,
                        "spring.rabbitmq.template.retry.initial-interval=50ms");
    }

    /** Temps passe dans la requete pour n creations validees. */
    private static Duration creer(ApplicationContext c, int n) {
        TransactionTemplate transaction = new TransactionTemplate(c.getBean(TransactionFactice.class));
        long debut = System.nanoTime();
        for (int i = 1; i <= n; i++) {
            ProgrammeCree programme = new ProgrammeCree((long) i, 7L, 4L);
            transaction.executeWithoutResult(s -> c.publishEvent(programme));
        }
        return Duration.ofNanos(System.nanoTime() - debut);
    }
}
