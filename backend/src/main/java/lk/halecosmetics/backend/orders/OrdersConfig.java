package lk.halecosmetics.backend.orders;

import org.springframework.boot.context.properties.EnableConfigurationProperties;
import org.springframework.context.annotation.Configuration;

// Turns on the two settings classes of the orders feature, so Spring fills them from application.properties.
@Configuration
@EnableConfigurationProperties({ DeliveryProperties.class, BankProperties.class })
class OrdersConfig {
}
