package com.example.demo.service;

import com.example.demo.data.CampusStore;
import org.junit.jupiter.api.Test;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import static org.mockito.ArgumentMatchers.*;
import static org.mockito.Mockito.*;

class MailServiceTests {
    @Test
    void deliveryFailureKeepsTheMessageQueuedForRetry() {
        CampusStore store = mock(CampusStore.class);
        OutboundMailDelivery delivery = mock(OutboundMailDelivery.class);
        UUID id = UUID.randomUUID();
        when(store.list(anyString())).thenReturn(List.of(Map.of("id", id,
                "recipient", "test@usms.ma", "subject", "Confirmation", "body", "Inscription confirmée")));
        doThrow(new IllegalStateException("Mail provider unavailable"))
                .when(delivery).send("test@usms.ma", "Confirmation", "Inscription confirmée");

        new MailService(store, delivery).deliver();

        verify(store).update(contains("attempts = attempts + 1"), eq(id));
        verify(store).update("DELETE FROM outbound_email WHERE id = ? AND attempts >= 10", id);
        verify(store, never()).update("DELETE FROM outbound_email WHERE id = ?", id);
    }
}
