package org.example.coaching;

import org.springframework.boot.SpringApplication;
import org.springframework.boot.autoconfigure.SpringBootApplication;
import org.springframework.cloud.openfeign.EnableFeignClients;

@SpringBootApplication
@EnableFeignClients
public class CoachingApplication {

    public static void main(String[] args) {
        SpringApplication.run(CoachingApplication.class, args);
    }

}
