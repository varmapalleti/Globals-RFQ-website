package com.globalrfq.rfq.config;

import org.springframework.boot.context.properties.ConfigurationProperties;

/** Public website address, used to build links that open after sign-in. */
@ConfigurationProperties(prefix = "app.frontend")
public record FrontendProperties(String baseUrl) {
    public FrontendProperties {
        baseUrl = baseUrl == null || baseUrl.isBlank() ? "http://localhost:5173" : baseUrl.trim().replaceAll("/+$", "");
    }

    public String attachmentUrl(String rfqPublicId, String attachmentPublicId) {
        return baseUrl + "/rfqs/" + rfqPublicId + "/attachments/" + attachmentPublicId;
    }
}
