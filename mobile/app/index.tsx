import { useState, useEffect } from "react";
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
import { loginBoutique } from "../lib/api";
import { useAuth } from "../lib/AuthContext";
import { colors, radius, spacing, shadow } from "../lib/theme";


export default function LoginScreen() {
  const [nom, setNom] = useState("");
  const [motDePasse, setMotDePasse] = useState("");
  const [motDePasseVisible, setMotDePasseVisible] = useState(false);
  const [loading, setLoading] = useState(false);
  const router = useRouter();
  const { setBoutique, boutique, admin, loading: authLoading } = useAuth();

  useEffect(() => {
    if (!authLoading) {
      if (boutique) {
        router.replace("/produits");
      } else if (admin) {
        router.replace("/admin-dashboard");
      }
    }
  }, [authLoading, boutique, admin]);
  

  async function handleLogin() {
    if (!nom || !motDePasse) {
      Alert.alert("Champs manquants", "Merci de remplir le nom et le mot de passe.");
      return;
    }

    setLoading(true);
    try {
      const result = await loginBoutique(nom, motDePasse);
      setBoutique(result);
      router.replace("/produits");
    } catch (error) {
      Alert.alert("Erreur", String(error).replace("Error: ", ""));
    } finally {
      setLoading(false);
    }
  }

  if (authLoading) {
    return (
      <View style={styles.container}>
        <ActivityIndicator color={colors.accent} />
      </View>
    );
  }

  return (
    <KeyboardAvoidingView
      style={styles.container}
      behavior={Platform.OS === "ios" ? "padding" : undefined}
    >
      {/* Logo */}
      <View style={styles.logoBlock}>
        <View style={styles.logoIcon}>
          <Ionicons name="leaf" size={26} color="#000" />
        </View>
        <Text style={styles.logoText}>GESTION</Text>
        <Text style={styles.logoSubtitle}>Gestion multi-boutiques</Text>
      </View>

      {/* Formulaire */}
      <View style={styles.form}>
        <Text style={styles.label}>Nom de la boutique</Text>
        <View style={styles.inputWrapper}>
          <View style={styles.iconBox}>
            <Ionicons name="storefront" size={16} color="#000" />
          </View>
          <TextInput
            style={styles.input}
            placeholder="Analakely"
            placeholderTextColor={colors.textMuted}
            value={nom}
            onChangeText={setNom}
            autoCapitalize="none"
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

        <TouchableOpacity
          style={styles.adminLink}
          onPress={() => router.push("/admin-login")}
        >
          <Text style={styles.adminLinkText}>Connexion administrateur ?</Text>
        </TouchableOpacity>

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

  adminLink: { alignItems: "flex-end", marginBottom: spacing.xl },
  adminLinkText: { color: colors.accent, fontSize: 13, fontWeight: "500" },

  button: {
    backgroundColor: colors.accent,
    borderRadius: radius.full,
    paddingVertical: spacing.md + 2,
    alignItems: "center",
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