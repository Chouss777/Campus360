package com.example.demo.service;

import com.example.demo.data.CampusStore;
import com.example.demo.web.ApiException;
import com.example.demo.web.Requests;
import org.junit.jupiter.api.Test;
import org.springframework.security.crypto.password.PasswordEncoder;
import java.time.Instant;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.ArgumentMatchers.*;
import static org.mockito.Mockito.*;

class AccountServiceTests {
    private final CampusStore store = mock(CampusStore.class);
    private final PasswordEncoder passwords = mock(PasswordEncoder.class);
    private final MailService mail = mock(MailService.class);
    private final AccountService accounts = new AccountService(store, mock(AccessService.class), passwords, mail);

    @Test
    void lookalikeUniversityDomainsAreRejected() {
        assertThrows(ApiException.class, () -> AccountService.universityEmail("test@usms.ma.example"));
        assertThrows(ApiException.class, () -> AccountService.universityEmail("test@sub.usms.ma"));
        assertThrows(ApiException.class, () -> AccountService.universityEmail("test@usms.ma"));
        assertEquals("test@usms.ac.ma", AccountService.universityEmail("TEST@USMS.AC.MA"));
    }

    @Test
    void passwordsOverTheBcryptByteLimitAreRejectedBeforePersistence() {
        var input = new Requests.Signup("Test", "Test", "test@usms.ac.ma", "é".repeat(40), null);
        var failure = assertThrows(ApiException.class, () -> accounts.signup(input));
        assertEquals("PASSWORD_TOO_LONG", failure.code);
        verifyNoInteractions(store);
    }

    @Test
    void passwordResetNeedsTheRightCodeAndThenChangesThePassword() {
        UUID id = UUID.randomUUID();
        Map<String, Object> user = new HashMap<>(Map.of("id", id, "estVerifie", true, "codeVerificationOtp", "hash",
                "verificationExpiresAt", Instant.now().plusSeconds(600), "verificationAttempts", 0));
        when(store.list(anyString(), any())).thenReturn(List.of(user));
        when(passwords.matches("111111", "hash")).thenReturn(false);
        when(passwords.matches("222222", "hash")).thenReturn(true);
        when(passwords.encode("nouveau-mdp")).thenReturn("new-hash");

        assertEquals("OTP_INVALID", assertThrows(ApiException.class,
                () -> accounts.resetPassword(new Requests.PasswordReset("test@usms.ac.ma", "111111", "nouveau-mdp"))).code);
        verify(store).update("UPDATE utilisateur SET verification_attempts = verification_attempts + 1 WHERE id = ?", id);

        assertEquals(id, accounts.resetPassword(new Requests.PasswordReset("test@usms.ac.ma", "222222", "nouveau-mdp")));
        verify(store).update(startsWith("UPDATE utilisateur SET mot_de_passe_hash = ?"), eq("new-hash"), eq(id));
    }

    @Test
    void forgotPasswordIsSilentForUnknownAddresses() {
        when(store.list(anyString(), any())).thenReturn(List.of());
        accounts.forgotPassword("inconnu@usms.ac.ma");
        verifyNoInteractions(mail);
    }

    @Test
    void expiredOtpCannotVerifyAnAccount() {
        Map<String, Object> user = new HashMap<>();
        user.put("id", UUID.randomUUID());
        user.put("estVerifie", false);
        user.put("verificationExpiresAt", Instant.now().minusSeconds(1));
        user.put("verificationAttempts", 0);
        when(store.one(anyString(), any())).thenReturn(user);

        var failure = assertThrows(ApiException.class,
                () -> accounts.verify(new Requests.Verification("test@usms.ac.ma", "123456")));

        assertEquals("OTP_EXPIRED", failure.code);
        verifyNoInteractions(passwords);
        verify(store, never()).update(anyString(), any());
    }

    @Test
    void repeatedWrongCodesAreCountedWithoutVerifyingTheUser() {
        UUID id = UUID.randomUUID();
        var user = Map.<String, Object>of("id", id, "estVerifie", false,
                "verificationExpiresAt", Instant.now().plusSeconds(600), "verificationAttempts", 0,
                "codeVerificationOtp", "hashed-code");
        when(store.one(anyString(), any())).thenReturn(user);
        when(passwords.matches("123456", "hashed-code")).thenReturn(false);

        var failure = assertThrows(ApiException.class,
                () -> accounts.verify(new Requests.Verification("test@usms.ac.ma", "123456")));

        assertEquals("OTP_INVALID", failure.code);
        verify(store).update("UPDATE utilisateur SET verification_attempts = verification_attempts + 1 WHERE id = ?", id);
    }

    @Test
    void repeatedFailedLoginsAreBlockedForFifteenMinutes() {
        when(store.list(anyString(), any())).thenReturn(List.of());
        var login = new Requests.Login("test@usms.ac.ma", "mauvais");
        for (int attempt = 0; attempt < 5; attempt++) {
            assertEquals("INVALID_CREDENTIALS", assertThrows(ApiException.class, () -> accounts.authenticate(login)).code);
        }
        assertEquals("LOGIN_RATE_LIMIT", assertThrows(ApiException.class, () -> accounts.authenticate(login)).code);
    }

    @Test
    void searchPatternsTreatWildcardsLiterally() {
        assertEquals("%50\\%\\_a\\\\b%", CampusStore.contains("50%_a\\b"));
    }

    @Test
    void verifiedEmailCannotBeRegisteredAgain() {
        when(store.list(anyString(), any())).thenReturn(List.of(Map.of("id", UUID.randomUUID(), "estVerifie", true)));
        var failure = assertThrows(ApiException.class,
                () -> accounts.signup(new Requests.Signup("Test", "Test", "test@usms.ac.ma", "motdepasse1", null)));
        assertEquals("EMAIL_EXISTS", failure.code);
        verifyNoInteractions(mail);
    }

    @Test
    void pendingUnexpiredSignupBlocksANewRegistration() {
        when(store.list(anyString(), any())).thenReturn(List.of(Map.of("id", UUID.randomUUID(), "estVerifie", false,
                "verificationExpiresAt", Instant.now().plusSeconds(3600))));
        var failure = assertThrows(ApiException.class,
                () -> accounts.signup(new Requests.Signup("Test", "Test", "test@usms.ac.ma", "motdepasse1", null)));
        assertEquals("EMAIL_EXISTS", failure.code);
        verifyNoInteractions(mail);
    }

    @Test
    void expiredUnverifiedSignupCanBeRedoneWithANewCode() {
        UUID id = UUID.randomUUID();
        when(store.list(anyString(), any())).thenReturn(List.of(Map.of("id", id, "estVerifie", false,
                "verificationExpiresAt", Instant.now().minusSeconds(1))));
        when(passwords.encode(anyString())).thenReturn("hash");

        accounts.signup(new Requests.Signup("Nouveau", "Nom", "test@usms.ac.ma", "motdepasse1", null));

        verify(store).update(startsWith("UPDATE utilisateur SET nom = ?"), eq("Nouveau"), eq("Nom"), eq("hash"), eq(id));
        verify(store).update(contains("interval '24 hours'"), eq("hash"), eq(id));
        verify(mail).enqueue(eq("test@usms.ac.ma"), contains("Vérifiez"), contains("24 heures"));
    }

    @Test
    void expiredVerificationCanBeResentAndQueuedForEmail() {
        UUID id = UUID.randomUUID();
        when(store.list(anyString(), any())).thenReturn(List.of(Map.of("id", id, "estVerifie", false,
                "verificationSentAt", Instant.now().minusSeconds(1000))));
        when(passwords.encode(anyString())).thenReturn("new-hash");

        accounts.resend("test@usms.ac.ma");

        verify(mail).enqueue(eq("test@usms.ac.ma"), contains("Vérifiez"), matches("(?s).*\\b[0-9]{6}\\b.*"));
    }
}
