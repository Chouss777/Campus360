package com.example.demo.service;

import org.springframework.beans.factory.annotation.Value;
import org.springframework.boot.autoconfigure.condition.ConditionalOnProperty;
import org.springframework.mail.javamail.MimeMessageHelper;
import org.springframework.mail.javamail.JavaMailSender;
import org.springframework.stereotype.Service;

@Service
@ConditionalOnProperty(prefix = "campus360.mail", name = "transport", havingValue = "smtp", matchIfMissing = true)
public class SmtpMailDelivery implements OutboundMailDelivery {
    private final JavaMailSender sender;
    private final String from;
    private final String appUrl;

    public SmtpMailDelivery(JavaMailSender sender,
                            @Value("${campus360.mail.from:campus360@usms.ac.ma}") String from,
                            @Value("${campus360.app-url}") String appUrl) {
        this.sender = sender;
        this.from = from;
        this.appUrl = appUrl;
    }

    @Override
    public void send(String recipient, String subject, String body) {
        sender.send(mime -> {
            // Plain text and HTML (logo + links): mail clients show the best version they support.
            var message = new MimeMessageHelper(mime, true, "UTF-8");
            message.setFrom(from);
            message.setTo(recipient);
            message.setSubject(subject);
            message.setText(MailLayout.text(body, appUrl), MailLayout.html(body, appUrl));
        });
    }
}
