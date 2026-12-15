package com.servicevault.service;

import java.security.SecureRandom;
import java.util.Locale;
import java.util.regex.Matcher;
import java.util.regex.Pattern;

/**
 * Generates and normalizes cryptographically secure, opaque QR identities for equipment.
 * Never embeds database primary keys or sequential identifiers.
 */
public final class QrIdentityGenerator {

    private static final String PREFIX = "SVP-";
    private static final char[] ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789".toCharArray();
    private static final int RANDOM_LENGTH = 24;
    private static final SecureRandom SECURE_RANDOM = new SecureRandom();
    private static final Pattern VALID_TOKEN_PATTERN = Pattern.compile("^SVP-[A-Z0-9]{12,60}$");
    private static final Pattern EMBEDDED_TOKEN_PATTERN = Pattern.compile("(?:servicevault://passport/|/passport/)(SVP-[A-Za-z0-9_-]{12,60})(?:[/?#].*)?$", Pattern.CASE_INSENSITIVE);

    private QrIdentityGenerator() {}

    public static String generate() {
        StringBuilder sb = new StringBuilder(PREFIX.length() + RANDOM_LENGTH);
        sb.append(PREFIX);
        for (int i = 0; i < RANDOM_LENGTH; i++) {
            sb.append(ALPHABET[SECURE_RANDOM.nextInt(ALPHABET.length)]);
        }
        return sb.toString();
    }

    /**
     * Extracts and validates an Equipment Passport QR token from either a raw token
     * or a servicevault:// / URL-wrapped passport payload.
     * Returns null when the input is blank or does not match a valid passport QR format.
     */
    public static String normalizeQrInput(String rawInput) {
        if (rawInput == null) {
            return null;
        }
        String trimmed = rawInput.trim();
        if (trimmed.isEmpty() || trimmed.length() > 256) {
            return null;
        }

        Matcher embedded = EMBEDDED_TOKEN_PATTERN.matcher(trimmed);
        String candidate = embedded.find() ? embedded.group(1) : trimmed;
        String upper = candidate.trim().toUpperCase(Locale.ROOT);
        if (!VALID_TOKEN_PATTERN.matcher(upper).matches()) {
            return null;
        }
        return upper;
    }
}
