package com.globalrfq.gateway.config;

import io.github.resilience4j.circuitbreaker.CircuitBreakerRegistry;
import io.github.resilience4j.timelimiter.TimeLimiterRegistry;
import org.junit.jupiter.api.Test;
import org.springframework.cloud.circuitbreaker.resilience4j.ReactiveResilience4JCircuitBreakerFactory;
import org.springframework.cloud.circuitbreaker.resilience4j.Resilience4JConfigurationProperties;
import reactor.core.publisher.Mono;

import java.time.Duration;

import static org.junit.jupiter.api.Assertions.assertEquals;

class GatewayResilienceConfigTest {

    @Test
    void configuresIdentityAndRfqTimeLimitersAboveOneSecondDefault() {
        TimeLimiterRegistry timeLimiterRegistry = TimeLimiterRegistry.ofDefaults();
        ReactiveResilience4JCircuitBreakerFactory factory = new ReactiveResilience4JCircuitBreakerFactory(
                CircuitBreakerRegistry.ofDefaults(),
                timeLimiterRegistry,
                null,
                new Resilience4JConfigurationProperties());

        new GatewayResilienceConfig()
                .gatewayTimeLimiterCustomizer(Duration.ofSeconds(25), Duration.ofSeconds(30))
                .customize(factory);

        assertEquals(Duration.ofSeconds(25),
                timeLimiterRegistry.getConfiguration("identityService").orElseThrow().getTimeoutDuration());
        assertEquals(Duration.ofSeconds(30),
                timeLimiterRegistry.getConfiguration("rfqService").orElseThrow().getTimeoutDuration());

        // Regression test: previously defaulted to 1s, prematurely failing auth/reset requests
        // while identity-service finished committing them.
        String result = factory.create("identityService")
                .run(Mono.delay(Duration.ofMillis(1200)).thenReturn("ok"),
                        ex -> Mono.just("fallback:" + ex.getClass().getSimpleName()))
                .block(Duration.ofSeconds(5));
        assertEquals("ok", result);
    }
}
