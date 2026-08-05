import { useEffect, useState } from "react";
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
  FlatList,
} from "react-native";
import { useRouter } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import { useAuth } from "../lib/AuthContext";
import { creerNouveauClient, getMonProfilAdmin, getToutesLesOrganisations } from "../lib/api";
import { colors, radius, spacing, shadow } from "../lib/theme";

interface Organisation {
  id: string;
  nom: string;
  actif: boolean;
  created_at: string;
  admins: { nom: string; email: string }[];
}

export default function SuperAdminScreen() {
  const { admin } = useAuth();
  const router = useRouter();

  const [estAutorise, setEstAutorise] = useState<boolean | null>(null);
  const [organisations, setOrganisations] = useState<Organisation[]>([]);
  const [loading, setLoading] = useState(true);

  const [nomOrganisation, setNomOrganisation] = useState("");
  const [nomAdmin, setNomAdmin] = useState("");
  const [emailAdmin, setEmailAdmin] = useState("");
  const [motDePasse, setMotDePasse] = useState("");
  const [motDePasseVisible, setMotDePasseVisible] = useState(false);
  const [creation, setCreation] = useState(false);

  useEffect(() => {
    verifierAcces();
  }, [admin]);

  async function verifierAcces() {
    if (!admin) return;
    try {
      const profil = await getMonProfilAdmin(admin.id);
      if (!profil.est_super_admin) {
        setEstAutorise(false);
        return;
      }
      setEstAutorise(true);
      const orgs = await getToutesLesOrganisations();
      setOrganisations(orgs as Organisation[]);
    } catch {
      setEstAutorise(false);
    } finally {
      setLoading(false);
    }
  }

  async function handleCreer() {
    if (!nomOrganisation || !nomAdmin || !emailAdmin || !motDePasse) {
      Alert.alert("Champs manquants", "Merci de remplir tous les champs.");
      return;
    }
    if (motDePasse.length < 6) {
      Alert.alert("Mot de passe trop court", "Minimum 6 caractères.");
      return;
    }

    setCreation(true);
    try {
      await creerNouveauClient(nomOrganisation.trim(), emailAdmin.trim(), motDePasse, nomAdmin.trim());
      setNomOrganisation("");
      setNomAdmin("");
      setEmailAdmin("");
      setMotDePasse("");
      const orgs = await getToutesLesOrganisations();
      setOrganisations(orgs as Organisation[]);
      Alert.alert("Client créé", `${nomOrganisation} a été ajouté avec succès.`);
    } catch (e) {
      Alert.alert("Erreur", String(e));
    } finally {
      setCreation(false);
    }
  }

  if (loading) {
    return (
      <View style={styles.center}>
        <ActivityIndicator color={colors.accent} />
      </View>
    );
  }

  if (estAutorise === false) {
    return (
      <View style={styles.center}>
        <Ionicons name="lock-closed" size={32} color={colors.danger} />
        <Text style={styles.accesRefuseText}>Accès réservé au super administrateur.</Text>
        <TouchableOpacity
          style={styles.backButtonCenter}
          onPress={() => (router.canGoBack() ? router.back() : router.replace("/admin-dashboard"))}
        >
          <Text style={styles.backButtonCenterText}>Retour</Text>
        </TouchableOpacity>
      </View>
    );
  }

  return (
    <KeyboardAvoidingView
      style={styles.container}
      behavior={Platform.OS === "ios" ? "padding" : undefined}
    >
      <ScrollView contentContainerStyle={{ paddingBottom: 40 }} keyboardShouldPersistTaps="handled">
        <View style={styles.header}>
          <TouchableOpacity
            onPress={() => (router.canGoBack() ? router.back() : router.replace("/admin-dashboard"))}
            style={styles.backButton}
          >
            <Ionicons name="chevron-back" size={22} color={colors.textPrimary} />
          </TouchableOpacity>
          <View>
            <Text style={styles.title}>Super Admin</Text>
            <Text style={styles.subtitle}>Gestion des clients</Text>
          </View>
        </View>

        <View style={styles.formCard}>
          <Text style={styles.sectionLabel}>Nouveau client</Text>

          <Text style={styles.label}>Nom de l'entreprise</Text>
          <TextInput
            style={styles.input}
            placeholder="Ex: Superette Rakoto"
            placeholderTextColor={colors.textMuted}
            value={nomOrganisation}
            onChangeText={setNomOrganisation}
          />

          <Text style={styles.label}>Nom de l'administrateur</Text>
          <TextInput
            style={styles.input}
            placeholder="Ex: Rakoto Jean"
            placeholderTextColor={colors.textMuted}
            value={nomAdmin}
            onChangeText={setNomAdmin}
          />

          <Text style={styles.label}>Email de connexion admin</Text>
          <TextInput
            style={styles.input}
            placeholder="admin@exemple.com"
            placeholderTextColor={colors.textMuted}
            value={emailAdmin}
            onChangeText={setEmailAdmin}
            autoCapitalize="none"
            keyboardType="email-address"
          />

          <Text style={styles.label}>Mot de passe</Text>
          <View style={styles.inputWrapper}>
            <TextInput
              style={styles.inputInline}
              placeholder="Minimum 6 caractères"
              placeholderTextColor={colors.textMuted}
              value={motDePasse}
              onChangeText={setMotDePasse}
              secureTextEntry={!motDePasseVisible}
            />
            <TouchableOpacity onPress={() => setMotDePasseVisible(!motDePasseVisible)}>
              <Ionicons
                name={motDePasseVisible ? "eye-off-outline" : "eye-outline"}
                size={18}
                color={colors.textMuted}
              />
            </TouchableOpacity>
          </View>

          <TouchableOpacity style={styles.button} onPress={handleCreer} disabled={creation}>
            {creation ? (
              <ActivityIndicator color="#000" />
            ) : (
              <>
                <Ionicons name="add-circle-outline" size={18} color="#000" />
                <Text style={styles.buttonText}>Créer le client</Text>
              </>
            )}
          </TouchableOpacity>
        </View>

        <Text style={styles.sectionLabel}>Clients existants ({organisations.length})</Text>
        {organisations.map((org) => (
          <View key={org.id} style={styles.orgCard}>
            <View style={styles.orgIconBox}>
              <Ionicons name="business-outline" size={18} color={colors.accent} />
            </View>
            <View style={{ flex: 1 }}>
              <Text style={styles.orgNom}>{org.nom}</Text>
              <Text style={styles.orgDetail}>
                {org.admins?.[0]?.nom ?? "Aucun admin"} · {org.admins?.[0]?.email ?? "—"}
              </Text>
            </View>
          </View>
        ))}
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.bg, paddingHorizontal: spacing.xl, paddingTop: 60 },
  center: { flex: 1, backgroundColor: colors.bg, justifyContent: "center", alignItems: "center", gap: spacing.md, padding: spacing.xxl },
  accesRefuseText: { color: colors.textSecondary, fontSize: 14, textAlign: "center" },
  backButtonCenter: {
    marginTop: spacing.md, backgroundColor: colors.surface, borderRadius: radius.sm,
    paddingHorizontal: spacing.xl, paddingVertical: spacing.md, borderWidth: 1, borderColor: colors.border,
  },
  backButtonCenterText: { color: colors.textPrimary, fontWeight: "600" },

  header: { flexDirection: "row", alignItems: "center", gap: spacing.md, marginBottom: spacing.xl },
  backButton: {
    width: 36, height: 36, borderRadius: radius.sm, backgroundColor: colors.surface,
    borderWidth: 1, borderColor: colors.border, justifyContent: "center", alignItems: "center",
  },
  title: { fontSize: 18, fontWeight: "700", color: colors.textPrimary },
  subtitle: { fontSize: 12, color: colors.textSecondary, marginTop: 1 },

  formCard: {
    backgroundColor: colors.surface, borderRadius: radius.lg, padding: spacing.xl,
    borderWidth: 1, borderColor: colors.border, marginBottom: spacing.xxl,
    ...shadow.soft,
  },
  sectionLabel: { fontSize: 13, color: colors.accent, fontWeight: "700", marginBottom: spacing.md, textTransform: "uppercase" },
  label: { fontSize: 13, color: colors.textSecondary, marginBottom: spacing.sm },
  input: {
    backgroundColor: colors.surfaceAlt, borderWidth: 1, borderColor: colors.borderStrong,
    borderRadius: radius.sm, padding: spacing.md, color: colors.textPrimary, marginBottom: spacing.lg, fontSize: 15,
  },
  inputWrapper: {
    flexDirection: "row", alignItems: "center", gap: spacing.sm,
    backgroundColor: colors.surfaceAlt, borderWidth: 1, borderColor: colors.borderStrong,
    borderRadius: radius.sm, paddingHorizontal: spacing.md, marginBottom: spacing.lg,
  },
  inputInline: { flex: 1, color: colors.textPrimary, paddingVertical: spacing.md, fontSize: 15 },

  button: {
    flexDirection: "row", backgroundColor: colors.accent, borderRadius: radius.sm, padding: spacing.md + 2,
    alignItems: "center", justifyContent: "center", gap: spacing.sm, marginTop: spacing.xs,
    ...shadow.accent,
  },
  buttonText: { color: "#000", fontWeight: "700", fontSize: 15 },

  orgCard: {
    flexDirection: "row", alignItems: "center", gap: spacing.md,
    backgroundColor: colors.surface, borderRadius: radius.md, padding: spacing.md,
    marginBottom: spacing.sm, borderWidth: 1, borderColor: colors.border,
  },
  orgIconBox: {
    width: 38, height: 38, borderRadius: radius.sm, backgroundColor: colors.accentSoft,
    justifyContent: "center", alignItems: "center",
  },
  orgNom: { fontSize: 14, fontWeight: "600", color: colors.textPrimary },
  orgDetail: { fontSize: 12, color: colors.textSecondary, marginTop: 2 },
});