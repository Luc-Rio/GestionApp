import { useState } from "react";
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  StyleSheet,
  Alert,
  ActivityIndicator,
  KeyboardAvoidingView,
  Platform,
} from "react-native";
import { useRouter } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import { loginAdmin } from "../lib/api";
import { useAuth } from "../lib/AuthContext";
import { colors, radius, spacing, shadow } from "../lib/theme";

export default function AdminLoginScreen() {
  const [email, setEmail] = useState("");
  const [motDePasse, setMotDePasse] = useState("");
  const [motDePasseVisible, setMotDePasseVisible] = useState(false);
  const [loading, setLoading] = useState(false);
  const router = useRouter();
  const { setAdmin } = useAuth();

  async function handleLogin() {
    if (!email || !motDePasse) {
      Alert.alert("Champs manquants", "Merci de remplir l'email et le mot de passe.");
      return;
    }

    setLoading(true);
    try {
      const result = await loginAdmin(email, motDePasse);
      setAdmin(result);
      router.replace("/admin-dashboard");
    } catch (error) {
      Alert.alert("Erreur", String(error));
    } finally {
      setLoading(false);
    }
  }

  return (
    <KeyboardAvoidingView
      style={styles.container}
      behavior={Platform.OS === "ios" ? "padding" : undefined}
    >
      <TouchableOpacity
        onPress={() => (router.canGoBack() ? router.back() : router.replace("/"))}
        style={styles.backButton}
      >
        <Ionicons name="chevron-back" size={22} color={colors.textPrimary} />
      </TouchableOpacity>

      {/* Logo */}
      <View style={styles.logoBlock}>
        <View style={styles.logoIcon}>
          <Ionicons name="shield-checkmark" size={26} color="#000" />
        </View>
        <Text style={styles.logoText}>GESTION</Text>
        <Text style={styles.logoSubtitle}>Espace administrateur</Text>
      </View>

      {/* Formulaire */}
      <View style={styles.form}>
        <Text style={styles.label}>Email</Text>
        <View style={styles.inputWrapper}>
          <View style={styles.iconBox}>
            <Ionicons name="mail" size={16} color="#000" />
          </View>
          <TextInput
            style={styles.input}
            placeholder="admin@gestionapp.local"
            placeholderTextColor={colors.textMuted}
            value={email}
            onChangeText={setEmail}
            autoCapitalize="none"
            keyboardType="email-address"
          />
        </View>

        <Text style={styles.label}>Mot de passe</Text>
        <View style={styles.inputWrapper}>
          <View style={styles.iconBox}>
            <Ionicons name="lock-closed" size={16} color="#000" />
          </View>
          <TextInput
            style={styles.input}
            placeholder="••••••••"
            placeholderTextColor={colors.textMuted}
            value={motDePasse}
            onChangeText={setMotDePasse}
            secureTextEntry={!motDePasseVisible}
          />
          <TouchableOpacity onPress={() => setMotDePasseVisible(!motDePasseVisible)}>
            <Ionicons
              name={motDePasseVisible ? "eye-off-outline" : "eye-outline"}
              size={19}
              color={colors.textMuted}
            />
          </TouchableOpacity>
        </View>

        <TouchableOpacity style={styles.button} onPress={handleLogin} disabled={loading}>
          {loading ? (
            <ActivityIndicator color="#000" />
          ) : (
            <Text style={styles.buttonText}>Se connecter</Text>
          )}
        </TouchableOpacity>
      </View>

      {/* Footer */}
      <View style={styles.footer}>
        <Text style={styles.footerText}>Développé par</Text>
        <Text style={styles.footerName}>NJARANIRINA Luc</Text>
      </View>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: colors.bg,
    justifyContent: "center",
    paddingHorizontal: spacing.xxl,
  },

  backButton: {
    position: "absolute",
    top: 60,
    left: spacing.xxl,
    width: 38,
    height: 38,
    borderRadius: radius.sm,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    justifyContent: "center",
    alignItems: "center",
  },

  logoBlock: { alignItems: "center", marginBottom: spacing.xxxl + spacing.md },
  logoIcon: {
    width: 56,
    height: 56,
    borderRadius: radius.xl,
    backgroundColor: colors.accent,
    justifyContent: "center",
    alignItems: "center",
    marginBottom: spacing.md,
    ...shadow.accent,
  },
  logoText: {
    fontSize: 28,
    fontWeight: "800",
    color: colors.textPrimary,
    letterSpacing: 1,
  },
  logoSubtitle: {
    fontSize: 13,
    color: colors.textSecondary,
    marginTop: 4,
  },

  form: { width: "100%" },
  label: { fontSize: 13, color: colors.textSecondary, marginBottom: spacing.sm, fontWeight: "500" },
  inputWrapper: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.md,
    backgroundColor: colors.surfaceAlt,
    borderWidth: 1,
    borderColor: colors.borderStrong,
    borderRadius: radius.md,
    paddingHorizontal: spacing.sm + 2,
    paddingVertical: spacing.sm,
    marginBottom: spacing.lg,
  },
  iconBox: {
    width: 34,
    height: 34,
    borderRadius: radius.sm,
    backgroundColor: colors.accent,
    justifyContent: "center",
    alignItems: "center",
  },
  input: { flex: 1, color: colors.textPrimary, fontSize: 15, paddingVertical: spacing.xs },

  button: {
    backgroundColor: colors.accent,
    borderRadius: radius.full,
    paddingVertical: spacing.md + 2,
    alignItems: "center",
    marginTop: spacing.sm,
    ...shadow.accent,
  },
  buttonText: { color: "#000", fontWeight: "700", fontSize: 16 },

  footer: { alignItems: "center", marginTop: spacing.xxxl + spacing.lg },
  footerText: { color: colors.textMuted, fontSize: 12 },
  footerName: {
    color: colors.textPrimary,
    fontSize: 14,
    fontWeight: "600",
    marginTop: 2,
    textDecorationLine: "underline",
    textDecorationColor: colors.border,
  },
});