import { useState } from "react";
import { Keyboard, KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { api, saveSession, User } from "@/src/servicevault";
import { Button, C, Card, ErrorBanner, Field, Icon } from "@/src/components";

type AuthMode = "login" | "register" | "invite";

export function AuthScreen({ onAuthenticated }: { onAuthenticated: (user: User) => void }) {
  const [mode, setMode] = useState<AuthMode>("login");
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [password, setPassword] = useState("");
  const [inviteCode, setInviteCode] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  function switchMode(next: AuthMode) {
    setMode(next);
    setError("");
  }

  async function handleSubmit() {
    setBusy(true);
    setError("");
    Keyboard.dismiss();
    try {
      if (mode === "login") {
        const res = await api.login(email.trim(), password);
        await saveSession(res.user, res.session_id);
        onAuthenticated(res.user);
      } else if (mode === "register") {
        if (!name.trim()) throw new Error("Full name is required.");
        if (password.length < 8) throw new Error("Password must be at least 8 characters.");
        const res = await api.register({
          name: name.trim(),
          email: email.trim(),
          password,
          phone: phone.trim() || undefined,
        });
        await saveSession(res.user, res.session_id);
        onAuthenticated(res.user);
      } else {
        if (!inviteCode.trim()) throw new Error("Invitation code is required.");
        if (password.length < 8) throw new Error("Password must be at least 8 characters.");
        const res = await api.acceptInvite({
          invite_code: inviteCode.trim(),
          name: name.trim() || undefined,
          password,
          phone: phone.trim() || undefined,
        });
        await saveSession(res.user, res.session_id);
        onAuthenticated(res.user);
      }
    } catch (err: any) {
      setError(err.message || "Authentication failed.");
    } finally {
      setBusy(false);
    }
  }

  const canSubmit =
    mode === "login"
      ? Boolean(email.trim() && password)
      : mode === "register"
        ? Boolean(name.trim() && email.trim() && password.length >= 8)
        : Boolean(inviteCode.trim() && password.length >= 8);

  return (
    <KeyboardAvoidingView style={local.root} behavior={Platform.OS === "ios" ? "padding" : "height"}>
      <ScrollView contentContainerStyle={local.wrap} keyboardShouldPersistTaps="handled">
        <View style={local.mark}>
          <View style={local.logoSquare}>
            <Icon name="shield-lock" size={32} color="#fff" />
          </View>
          <Text style={local.brand}>SERVICEVAULT</Text>
          <Text style={local.tag}>MULTI-SERVICE MAINTENANCE & DIAGNOSTIC PLATFORM</Text>
        </View>

        <Card style={local.card}>
          <View style={local.modeRow}>
            {(
              [
                { key: "login", label: "Sign In" },
                { key: "register", label: "Customer Sign Up" },
                { key: "invite", label: "Staff Invite" },
              ] as const
            ).map((m) => (
              <Pressable
                key={m.key}
                onPress={() => switchMode(m.key)}
                style={[local.modeTab, mode === m.key && local.modeTabActive]}
              >
                <Text style={[local.modeText, mode === m.key && local.modeTextActive]}>{m.label}</Text>
              </Pressable>
            ))}
          </View>

          <Text style={local.eyebrow}>
            {mode === "login"
              ? "SECURE WORKSPACE"
              : mode === "register"
                ? "CUSTOMER REGISTRATION"
                : "STAFF ONBOARDING"}
          </Text>
          <Text style={local.title}>
            {mode === "login"
              ? "Welcome back."
              : mode === "register"
                ? "Create your account."
                : "Activate staff invite."}
          </Text>
          <Text style={local.copy}>
            {mode === "login"
              ? "Sign in with your ServiceVault credentials."
              : mode === "register"
                ? "Register as a customer to manage equipment, request maintenance, and use AI triage."
                : "Enter the invitation code issued by your Service Operations Manager."}
          </Text>

          {mode === "invite" && (
            <Field
              label="INVITATION CODE"
              value={inviteCode}
              onChangeText={setInviteCode}
              placeholder="e.g. SV-INV-XXXXXX"
              autoCapitalize="none"
            />
          )}

          {(mode === "register" || mode === "invite") && (
            <Field
              label={mode === "invite" ? "FULL NAME (OPTIONAL OVERRIDE)" : "FULL NAME"}
              value={name}
              onChangeText={setName}
              placeholder="Your full name"
              autoCapitalize="words"
            />
          )}

          {(mode === "login" || mode === "register") && (
            <Field
              label="EMAIL ADDRESS"
              value={email}
              onChangeText={setEmail}
              placeholder="you@company.com"
              keyboardType="email-address"
              autoCapitalize="none"
            />
          )}

          {(mode === "register" || mode === "invite") && (
            <Field
              label="PHONE NUMBER (OPTIONAL)"
              value={phone}
              onChangeText={setPhone}
              placeholder="+91 98765 43210"
              keyboardType="phone-pad"
            />
          )}

          <Field
            label={mode === "login" ? "PASSWORD" : "PASSWORD (MIN 8 CHARACTERS)"}
            value={password}
            onChangeText={setPassword}
            placeholder="Enter password"
            secureTextEntry
          />

          {error ? <ErrorBanner message={error} /> : null}

          <Button
            label={
              busy
                ? "Authenticating..."
                : mode === "login"
                  ? "Sign in to ServiceVault"
                  : mode === "register"
                    ? "Create customer account"
                    : "Activate staff account"
            }
            onPress={handleSubmit}
            icon="arrow-right"
            disabled={busy || !canSubmit}
          />
        </Card>

        <Text style={local.footer}>SERVICEVAULT · HVAC · APPLIANCES · ELECTRICAL · INDUSTRIAL · IT</Text>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const local = StyleSheet.create({
  root: { flex: 1, backgroundColor: C.bg },
  wrap: { flexGrow: 1, justifyContent: "center", paddingHorizontal: 20, paddingVertical: 40 },
  mark: { alignItems: "center", marginBottom: 24 },
  logoSquare: {
    width: 64,
    height: 64,
    borderRadius: 18,
    backgroundColor: C.orange,
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 12,
  },
  brand: { color: C.text, fontSize: 24, fontWeight: "900", letterSpacing: 2.2 },
  tag: { color: C.muted, fontSize: 10, letterSpacing: 1.1, marginTop: 6, textAlign: "center" },
  card: { maxWidth: 520, width: "100%", alignSelf: "center" },
  modeRow: { flexDirection: "row", gap: 6, marginBottom: 18 },
  modeTab: {
    flex: 1,
    minHeight: 40,
    borderRadius: 10,
    backgroundColor: C.panel2,
    borderWidth: 1,
    borderColor: C.border,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 6,
  },
  modeTabActive: { backgroundColor: C.orangeSoft, borderColor: C.orange },
  modeText: { color: C.muted, fontSize: 11, fontWeight: "800", textAlign: "center" },
  modeTextActive: { color: "#FED7AA" },
  eyebrow: { color: C.orange, fontSize: 11, fontWeight: "900", letterSpacing: 1.2 },
  title: { color: C.text, fontSize: 26, fontWeight: "900", marginTop: 6 },
  copy: { color: C.muted, fontSize: 13, lineHeight: 20, marginTop: 6, marginBottom: 18 },
  footer: { color: "#475569", textAlign: "center", fontSize: 9, letterSpacing: 1, marginTop: 22 },
});
