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
  ScrollView,
} from "react-native";
import { useRouter } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import { creerBoutiqueComplete } from "../lib/api";
import { colors, radius, spacing, shadow } from "../lib/theme";

export default function AdminBoutiqueFormScreen() {
  const router = useRouter();
  const [identifiant, setIdentifiant] = useState("");
  const [nom, setNom] = useState("");
  const [motDePasse, setMotDePasse] = useState("");
  const [loading, setLoading] = useState(false);
  const [motDePasseVisible, setMotDePasseVisible] = useState(false);

  async function handleCreer() {
    if (!identifiant || !nom || !motDePasse) {
      Alert.alert("Champs manquants", "Merci de remplir tous les champs.");
      return;
    }

    if (motDePasse.length < 6) {
      Alert.alert("Mot de passe trop court", "Minimum 6 caractères.");
      return;
    }

    setLoading(true);
    try {
      await creerBoutiqueComplete(identifiant.trim(), nom.trim(), motDePasse);
      Alert.alert("Boutique créée", `${nom} a été ajoutée avec succès.`, [
        { text: "OK", onPress: () => router.back() },
      ]);
    } catch (e) {
      Alert.alert("Erreur", String(e));
    } finally {
      setLoading(false);
    }
  }

  return (
    <KeyboardAvoidingView
      style={styles.container}
      behavior={Platform.OS === "ios" ? "padding" : undefined}
    >
      <ScrollView contentContainerStyle={{ paddingBottom: 40 }} keyboardShouldPersistTaps="handled">
        <View style={styles.header}>
          <TouchableOpacity
            onPress={() => (router.canGoBack() ? router.back() : router.replace("/"))}
            style={styles.backButton}
          >
            <Ionicons name="chevron-back" size={22} color={colors.textPrimary} />
          </TouchableOpacity>
          <Text style={styles.title}>Nouvelle boutique</Text>
        </View>

        <View style={styles.iconCircle}>
          <Ionicons name="storefront" size={26} color={colors.accent} />
        </View>

        <Text style={styles.label}>Identifiant de connexion</Text>
        <View style={styles.inputWrapper}>
          <Ionicons name="log-in-outline" size={17} color={colors.textMuted} />
          <TextInput
            style={styles.input}
            placeholder="ankorondrano"
            placeholderTextColor={colors.textMuted}
            value={identifiant}
            onChangeText={setIdentifiant}
            autoCapitalize="none"
          />
        </View>
        <Text style={styles.helperText}>
          Le vendeur tapera ce mot pour se connecter.
        </Text>

        <Text style={styles.label}>Nom affiché</Text>
        <View style={styles.inputWrapper}>
          <Ionicons name="business-outline" size={17} color={colors.textMuted} />
          <TextInput
            style={styles.input}
            placeholder="Boutique Ankorondrano"
            placeholderTextColor={colors.textMuted}
            value={nom}
            onChangeText={setNom}
          />
        </View>

        <Text style={styles.label}>Mot de passe</Text>
        <View style={styles.inputWrapper}>
          <Ionicons name="lock-closed-outline" size={17} color={colors.textMuted} />
          <TextInput
            style={styles.input}
            placeholder="Minimum 6 caractères"
            placeholderTextColor={colors.textMuted}
            value={motDePasse}
            onChangeText={setMotDePasse}
            secureTextEntry={!motDePasseVisible}
          />
          <TouchableOpacity onPress={() => setMotDePasseVisible(!motDePasseVisible)}>
            <Ionicons
              name={motDePasseVisible ? "eye-off-outline" : "eye-outline"}
              size={17}
              color={colors.textMuted}
            />
          </TouchableOpacity>
        </View>

        <TouchableOpacity style={styles.button} onPress={handleCreer} disabled={loading}>
          {loading ? (
            <ActivityIndicator color="#000" />
          ) : (
            <>
              <Ionicons name="add-circle-outline" size={18} color="#000" />
              <Text style={styles.buttonText}>Créer la boutique</Text>
            </>
          )}
        </TouchableOpacity>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.bg, paddingHorizontal: spacing.xl, paddingTop: 60 },
  header: { flexDirection: "row", alignItems: "center", gap: spacing.md, marginBottom: spacing.xl },
  backButton: {
    width: 36, height: 36, borderRadius: radius.sm, backgroundColor: colors.surface,
    borderWidth: 1, borderColor: colors.border, justifyContent: "center", alignItems: "center",
  },
  title: { fontSize: 18, fontWeight: "700", color: colors.textPrimary },

  iconCircle: {
    width: 56, height: 56, borderRadius: radius.xl, backgroundColor: colors.accentSoft,
    borderWidth: 1, borderColor: colors.accentSoftBorder, justifyContent: "center", alignItems: "center",
    alignSelf: "center", marginBottom: spacing.xl,
  },

  label: { fontSize: 13, color: colors.textSecondary, marginBottom: spacing.sm, fontWeight: "500" },
  inputWrapper: {
    flexDirection: "row", alignItems: "center", gap: spacing.sm,
    backgroundColor: colors.surfaceAlt, borderWidth: 1, borderColor: colors.borderStrong,
    borderRadius: radius.sm, paddingHorizontal: spacing.md, marginBottom: spacing.xs,
  },
  input: { flex: 1, color: colors.textPrimary, paddingVertical: spacing.md, fontSize: 15 },
  helperText: { fontSize: 11, color: colors.textMuted, marginBottom: spacing.lg },

  button: {
    flexDirection: "row", backgroundColor: colors.accent, borderRadius: radius.sm, padding: spacing.md + 2,
    alignItems: "center", justifyContent: "center", gap: spacing.sm, marginTop: spacing.xs,
    ...shadow.accent,
  },
  buttonText: { color: "#000", fontWeight: "700", fontSize: 15 },
});