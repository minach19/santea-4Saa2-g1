package tn.esprit.sante.analyse;

import org.springframework.boot.SpringApplication;
import org.springframework.boot.autoconfigure.SpringBootApplication;
import org.springframework.boot.context.properties.ConfigurationPropertiesScan;
import org.springframework.cloud.client.discovery.EnableDiscoveryClient;

@SpringBootApplication
@ConfigurationPropertiesScan
@EnableDiscoveryClient   // Eureka : client de decouverte
public class AnalyseServiceApplication {
    public static void main(String[] args) {
        SpringApplication.run(AnalyseServiceApplication.class, args);
    }
}
