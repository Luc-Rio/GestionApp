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
  Switch,
} from "react-native";
import { useRouter, useLocalSearchParams } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import {
  modifierBoutiqueAdmin,
  changerMotDePasseBoutique,
  changerIdentifiantBoutique,
} from "../lib/api";
import { colors, radius, spacing, shadow } from "../lib/theme";

export default function AdminBoutiqueEditScreen() {
  const router = useRouter();
  const params = useLocalSearchParams<{
    id: string;
    nom: string;
    actif: string;
    identifiant: string;
  }>();

  const [nom, setNom] = useState(params.nom || "");
  const [actif, setActif] = useState(params.actif === "true");
  const [loading, setLoading] = useState(false);

  const [identifiant, setIdentifiant] = useState(params.identifiant || "");
  const [loadingIdentifiant, setLoadingIdentifiant] = useState(false);

  const [nouveauMotDePasse, setNouveauMotDePasse] = useState("");
  const [loadingMotDePasse, setLoadingMotDePasse] = useState(false);
  const [motDePasseVisible, setMotDePasseVisible] = useState(false);

  async function handleEnregistrer() {
    if (!nom.trim()) {
      Alert.alert("Champ manquant", "Le nom de la boutique ne peut pas être vide.");
      return;
    }

    setLoading(true);
    try {
      await modifierBoutiqueAdmin(params.id, nom.trim(), actif);
      Alert.alert("Boutique modifiée", "Les changements ont été enregistrés.");
    } catch (e) {
      Alert.alert("Erreur", String(e));
    } finally {
      setLoading(false);
    }
  }

  function confirmerChangementStatut(nouvelEtat: boolean) {
    if (nouvelEtat) {
      setActif(true);
      return;
    }
    Alert.alert(
      "Désactiver la boutique",
      "La boutique ne pourra plus se connecter. Son historique restera consultable. Confirmer ?",
      [
        { text: "Annuler", style: "cancel" },
        { text: "Désactiver", style: "destructive", onPress: () => setActif(false) },
      ]
    );
  }

  async function handleChangerIdentifiant() {
    if (!identifiant.trim() || identifiant.trim() === params.identifiant) {
      Alert.alert("Aucun changement", "Entrez un identifiant différent.");
      return;
    }

    setLoadingIdentifiant(true);
    try {
      await changerIdentifiantBoutique(params.id, identifiant.trim());
      Alert.alert("Identifiant modifié", `Le vendeur se connecte maintenant avec "${identifiant.trim()}".`);
    } catch (e) {
      Alert.alert("Erreur", String(e));
    } finally {
      setLoadingIdentifiant(false);
    }
  }

  async function handleChangerMotDePasse() {
    if (nouveauMotDePasse.length < 6) {
      Alert.alert("Mot de passe trop court", "Minimum 6 caractères.");
      return;
    }

    setLoadingMotDePasse(true);
    try {
      await changerMotDePasseBoutique(params.id, nouveauMotDePasse);
      setNouveauMotDePasse("");
      Alert.alert("Mot de passe modifié", "Le nouveau mot de passe est actif.");
    } catch (e) {
      Alert.alert("Erreur", String(e));
    } finally {
      setLoadingMotDePasse(false);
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
          <Text style={styles.title}>Modifier la boutique</Text>
        </View>

        <View style={styles.iconCircle}>
          <Ionicons name="storefront" size={26} color={colors.accent} />
        </View>

        {/* Section infos générales */}
        <Text style={styles.sectionLabel}>Informations générales</Text>
        <Text style={styles.label}>Nom de la boutique</Text>
        <View style={styles.inputWrapper}>
          <Ionicons name="business-outline" size={17} color={colors.textMuted} />
          <TextInput
            style={styles.input}
            value={nom}
            onChangeText={setNom}
            placeholderTextColor={colors.textMuted}
          />
        </View>

        <View style={styles.switchRow}>
          <View style={{ flex: 1 }}>
            <Text style={styles.switchLabel}>Boutique active</Text>
            <Text style={styles.switchSubLabel}>
              {actif ? "Peut se connecter normalement." : "Ne peut plus se connecter."}
            </Text>
          </View>
          <Switch
            value={actif}
            onValueChange={confirmerChangementStatut}
            trackColor={{ false: colors.borderStrong, true: colors.accentSoftBorder }}
            thumbColor={actif ? colors.accent : colors.textMuted}
          />
        </View>

        {/* Section identifiant */}
        <Text style={[styles.sectionLabel, { marginTop: spacing.xxl }]}>
          Identifiant de connexion
        </Text>
        <View style={styles.inputWrapper}>
          <Ionicons name="log-in-outline" size={17} color={colors.textMuted} />
          <TextInput
            style={styles.input}
            value={identifiant}
            onChangeText={setIdentifiant}
            autoCapitalize="none"
            placeholderTextColor={colors.textMuted}
          />
        </View>
        <TouchableOpacity
          style={styles.secondaryButton}
          onPress={handleChangerIdentifiant}
          disabled={loadingIdentifiant}
        >
          {loadingIdentifiant ? (
            <ActivityIndicator color={colors.accent} />
          ) : (
            <Text style={styles.secondaryButtonText}>Modifier l'identifiant</Text>
          )}
        </TouchableOpacity>

        {/* Section mot de passe */}
        <Text style={[styles.sectionLabel, { marginTop: spacing.xxl }]}>
          Réinitialiser le mot de passe
        </Text>
        <View style={styles.inputWrapper}>
          <Ionicons name="lock-closed-outline" size={17} color={colors.textMuted} />
          <TextInput
            style={styles.input}
            value={nouveauMotDePasse}
            onChangeText={setNouveauMotDePasse}
            placeholder="Nouveau mot de passe"
            placeholderTextColor={colors.textMuted}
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
        <TouchableOpacity
          style={styles.secondaryButton}
          onPress={handleChangerMotDePasse}
          disabled={loadingMotDePasse}
        >
          {loadingMotDePasse ? (
            <ActivityIndicator color={colors.accent} />
          ) : (
            <Text style={styles.secondaryButtonText}>Modifier le mot de passe</Text>
          )}
        </TouchableOpacity>

        {/* Bouton Enregistrer déplacé en bas */}
        <TouchableOpacity
          style={[styles.button, { marginTop: spacing.xxl }]}
          onPress={handleEnregistrer}
          disabled={loading}
        >
          {loading ? (
            <ActivityIndicator color="#000" />
          ) : (
            <>
              <Ionicons name="checkmark-circle-outline" size={18} color="#000" />
              <Text style={styles.buttonText}>Enregistrer</Text>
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

  sectionLabel: { fontSize: 13, color: colors.accent, fontWeight: "700", marginBottom: spacing.md, textTransform: "uppercase" },

  label: { fontSize: 13, color: colors.textSecondary, marginBottom: spacing.sm, fontWeight: "500" },
  inputWrapper: {
    flexDirection: "row", alignItems: "center", gap: spacing.sm,
    backgroundColor: colors.surfaceAlt, borderWidth: 1, borderColor: colors.borderStrong,
    borderRadius: radius.sm, paddingHorizontal: spacing.md, marginBottom: spacing.md,
  },
  input: { flex: 1, color: colors.textPrimary, paddingVertical: spacing.md, fontSize: 15 },

  switchRow: {
    flexDirection: "row", alignItems: "center", backgroundColor: colors.surface,
    borderRadius: radius.md, padding: spacing.lg, borderWidth: 1, borderColor: colors.border,
    marginBottom: spacing.lg, gap: spacing.md,
  },
  switchLabel: { fontSize: 14, fontWeight: "600", color: colors.textPrimary },
  switchSubLabel: { fontSize: 12, color: colors.textSecondary, marginTop: 2 },

  button: {
    flexDirection: "row", backgroundColor: colors.accent, borderRadius: radius.sm, padding: spacing.md + 2,
    alignItems: "center", justifyContent: "center", gap: spacing.sm,
    ...shadow.accent,
  },
  buttonText: { color: "#000", fontWeight: "700", fontSize: 15 },

  secondaryButton: {
    backgroundColor: colors.surfaceAlt, borderRadius: radius.sm, padding: spacing.md,
    alignItems: "center", borderWidth: 1, borderColor: colors.borderStrong,
  },
  secondaryButtonText: { color: colors.accent, fontWeight: "600", fontSize: 14 },
});