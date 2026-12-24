package com.example.demo.service;

import org.junit.jupiter.api.Test;
import static org.junit.jupiter.api.Assertions.*;

class MailLayoutTests {
    @Test
    void htmlEmailHasLogoLinksAndEscapedText() {
        String html = MailLayout.html("Bonjour <b>Sara</b>,\nVoir : https://campus360.space/#/events/1", "https://campus360.space");
        assertTrue(html.contains("src=\"https://campus360.space/email-logo.png\""));
        assertTrue(html.contains("&lt;b&gt;Sara&lt;/b&gt;,<br>"));
        assertTrue(html.contains("<a href=\"https://campus360.space/#/events/1\""));
        assertTrue(html.contains(MailLayout.INSTAGRAM));
        assertTrue(MailLayout.text("Bonjour", "https://campus360.space").contains("Instagram : " + MailLayout.INSTAGRAM));
    }
}
