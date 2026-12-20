package com.globalrfq.gateway.config;

import io.github.resilience4j.timelimiter.TimeLimiterConfig;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.cloud.circuitbreaker.resilience4j.ReactiveResilience4JCircuitBreakerFactory;
import org.springframework.cloud.circuitbreaker.resilience4j.Resilience4JConfigBuilder;
import org.springframework.cloud.client.circuitbreaker.Customizer;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;

import java.time.Duration;

/**
 * Configures realistic Resilience4j TimeLimiter durations for gateway routes.
 * Spring Cloud's default TimeLimiter is 1 second, which cancels valid BCrypt and
 * remote-RDS auth/RFQ operations before the downstream service finishes.
 */
@Configuration
public class GatewayResilienceConfig {

    private static final Logger log = LoggerFactory.getLogger(GatewayResilienceConfig.class);

    @Bean
    public Customizer<ReactiveResilience4JCircuitBreakerFactory> gatewayTimeLimiterCustomizer(
            @Value("${app.gateway.identity-timeout:25s}") Duration identityTimeout,
            @Value("${app.gateway.rfq-timeout:30s}") Duration rfqTimeout) {
        return factory -> {
            TimeLimiterConfig identityConfig = TimeLimiterConfig.custom()
                    .timeoutDuration(identityTimeout)
                    .cancelRunningFuture(true)
                    .build();
            TimeLimiterConfig rfqConfig = TimeLimiterConfig.custom()
                    .timeoutDuration(rfqTimeout)
                    .cancelRunningFuture(true)
                    .build();

            factory.configureDefault(id -> new Resilience4JConfigBuilder(id)
                    .circuitBreakerConfig(factory.getCircuitBreakerRegistry().getDefaultConfig())
                    .timeLimiterConfig(identityConfig)
                    .build());
            factory.getTimeLimiterRegistry().addConfiguration("identityService", identityConfig);
            factory.getTimeLimiterRegistry().addConfiguration("rfqService", rfqConfig);
            log.info("Configured gateway circuit-breaker timeouts: identityService={} rfqService={}",
                    identityTimeout, rfqTimeout);
        };
    }
}
