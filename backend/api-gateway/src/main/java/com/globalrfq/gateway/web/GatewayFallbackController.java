package com.globalrfq.gateway.web;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.cloud.gateway.support.ServerWebExchangeUtils;
import org.springframework.http.HttpHeaders;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.http.server.reactive.ServerHttpRequest;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.server.ServerWebExchange;

import java.time.Instant;

@RestController
public class GatewayFallbackController {

    private static final Logger log = LoggerFactory.getLogger(GatewayFallbackController.class);

    @RequestMapping("/fallback/identity")
    public ResponseEntity<GatewayError> identityUnavailable(ServerWebExchange exchange) {
        ServerHttpRequest request = exchange.getRequest();
        String correlationId = request.getHeaders().getFirst("X-Correlation-Id");
        Throwable cause = exchange.getAttribute(ServerWebExchangeUtils.CIRCUITBREAKER_EXECUTION_EXCEPTION_ATTR);
        log.warn("gateway_fallback service=identity path={} correlation_id={} cause={} message={}",
                request.getPath().value(),
                correlationId == null ? "-" : correlationId,
                cause == null ? "unknown" : cause.getClass().getSimpleName(),
                cause == null ? "-" : cause.getMessage());

        GatewayError body = new GatewayError(
                Instant.now(),
                HttpStatus.SERVICE_UNAVAILABLE.value(),
                "SERVICE_UNAVAILABLE",
                "Sign-in service is temporarily busy. Please try again shortly.",
                request.getPath().value(),
                correlationId
        );
        return ResponseEntity.status(HttpStatus.SERVICE_UNAVAILABLE)
                .header(HttpHeaders.RETRY_AFTER, "5")
                .body(body);
    }

    public record GatewayError(
            Instant timestamp,
            int status,
            String code,
            String message,
            String path,
            String correlationId
    ) {
    }
}
