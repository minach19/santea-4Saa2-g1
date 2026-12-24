package com.santea.servicesantequotidienne.healix;

import org.springframework.beans.factory.annotation.Value;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.http.client.SimpleClientHttpRequestFactory;
import org.springframework.web.client.RestClient;

import java.time.Duration;

@Configuration
public class HealixClientConfiguration {
    @Bean
    RestClient healixRestClient(
            RestClient.Builder builder,
            @Value("${healix.api-base-url:https://disease-predictor-6lcc.onrender.com}") String baseUrl,
            @Value("${healix.connect-timeout:3s}") Duration connectTimeout,
            @Value("${healix.read-timeout:45s}") Duration readTimeout) {
        SimpleClientHttpRequestFactory requestFactory = new SimpleClientHttpRequestFactory();
        requestFactory.setConnectTimeout(connectTimeout);
        requestFactory.setReadTimeout(readTimeout);
        return builder.clone()
                .baseUrl(baseUrl)
                .requestFactory(requestFactory)
                .build();
    }
}
