package com.example.demo.service;

import java.util.regex.Matcher;
import java.util.regex.Pattern;

/** Wraps every outgoing email: Campus360 logo, the message, and links to the site and Instagram. */
final class MailLayout {
    static final String INSTAGRAM = "https://www.instagram.com/campus360_khouribga/";
    private static final Pattern LINK = Pattern.compile("https?://[^\\s<]+");

    private MailLayout() {}

    static String text(String body, String appUrl) {
        return body.strip() + "\n\n—\nCampus360 · La plateforme de la vie étudiante\nSite : " + appUrl + "\nInstagram : " + INSTAGRAM + "\n";
    }

    static String html(String body, String appUrl) {
        String safe = escape(body.strip());
        Matcher links = LINK.matcher(safe);
        StringBuilder content = new StringBuilder();
        while (links.find()) {
            links.appendReplacement(content, Matcher.quoteReplacement(
                    "<a href=\"" + links.group() + "\" style=\"color:#6a4cff\">" + links.group() + "</a>"));
        }
        links.appendTail(content);
        String paragraphs = content.toString().replace("\r\n", "\n").replace("\n", "<br>");
        return """
                <!DOCTYPE html><html lang="fr"><body style="margin:0;padding:24px 12px;background:#f8f9ff;font-family:Arial,Helvetica,sans-serif;color:#1e284a">
                <table role="presentation" width="100%%" cellpadding="0" cellspacing="0" style="max-width:560px;margin:0 auto;background:#ffffff;border:1px solid #eae7f5;border-radius:16px">
                <tr><td style="padding:24px 28px 8px;text-align:center"><a href="%1$s"><img src="%1$s/email-logo.png" width="170" alt="Campus360" style="border:0;max-width:170px;height:auto"></a></td></tr>
                <tr><td style="padding:8px 28px 24px;font-size:15px;line-height:1.6">%2$s</td></tr>
                <tr><td style="padding:16px 28px 22px;border-top:1px solid #eae7f5;font-size:12px;line-height:1.6;color:#68748d;text-align:center">
                Campus360 · La plateforme de la vie étudiante<br>
                <a href="%1$s" style="color:#6a4cff">Visiter le site</a> &nbsp;·&nbsp; <a href="%3$s" style="color:#6a4cff">Instagram</a>
                </td></tr></table></body></html>
                """.formatted(appUrl, paragraphs, INSTAGRAM);
    }

    private static String escape(String text) {
        return text.replace("&", "&amp;").replace("<", "&lt;").replace(">", "&gt;").replace("\"", "&quot;");
    }
}
