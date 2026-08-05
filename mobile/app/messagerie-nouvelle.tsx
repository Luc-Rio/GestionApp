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
} from "react-native";
import { useRouter } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import { useAuth } from "../lib/AuthContext";
import { getAllProduits, creerDemandeMessage } from "../lib/api";
import { colors, radius, spacing, shadow } from "../lib/theme";

interface ProduitOption {
  id: string;
  nom: string;
}

export default function MessagerieNouvelleScreen() {
  const { boutique } = useAuth();
  const router = useRouter();
  const [produits, setProduits] = useState<ProduitOption[]>([]);
  const [recherche, setRecherche] = useState("");
  const [produitSelectionne, setProduitSelectionne] = useState<ProduitOption | null>(null);
  const [quantite, setQuantite] = useState("");
  const [loading, setLoading] = useState(false);
  const [loadingProduits, setLoadingProduits] = useState(true);

  useEffect(() => {
    getAllProduits()
      .then((data) => {
        // Ne garde qu'un nom de produit unique (peu importe la boutique d'origine)
        const noms = new Map<string, ProduitOption>();
        data.forEach((p: any) => {
          if (!noms.has(p.nom)) noms.set(p.nom, { id: p.id, nom: p.nom });
        });
        setProduits(Array.from(noms.values()));
      })
      .finally(() => setLoadingProduits(false));
  }, []);

  const produitsFiltres = produits.filter((p) =>
    p.nom.toLowerCase().includes(recherche.toLowerCase().trim())
  );

  async function handleCreer() {
    if (!produitSelectionne || !quantite || !boutique) {
      Alert.alert("Champs manquants", "Choisissez un produit et une quantité.");
      return;
    }

    setLoading(true);
    try {
      await creerDemandeMessage(
        produitSelectionne.id,
        produitSelectionne.nom,
        parseInt(quantite, 10),
        boutique.id
      );
      router.back();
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
      <View style={styles.header}>
        <TouchableOpacity
          onPress={() => (router.canGoBack() ? router.back() : router.replace("/"))}
          style={styles.backButton}
        >
          <Ionicons name="chevron-back" size={22} color={colors.textPrimary} />
        </TouchableOpacity>
        <Text style={styles.title}>Nouvelle demande</Text>
      </View>

      {!produitSelectionne ? (
        <>
          <View style={styles.searchBar}>
            <Ionicons name="search" size={18} color={colors.textMuted} />
            <TextInput
              style={styles.searchInput}
              placeholder="Rechercher un produit"
              placeholderTextColor={colors.textMuted}
              value={recherche}
              onChangeText={setRecherche}
            />
          </View>

          {loadingProduits ? (
            <ActivityIndicator color={colors.accent} style={{ marginTop: 40 }} />
          ) : (
            <ScrollView contentContainerStyle={{ paddingBottom: 40 }}>
              {produitsFiltres.map((p) => (
                <TouchableOpacity
                  key={p.nom}
                  style={styles.produitRow}
                  onPress={() => setProduitSelectionne(p)}
                >
                  <Ionicons name="cube-outline" size={18} color={colors.textSecondary} />
                  <Text style={styles.produitRowText}>{p.nom}</Text>
                  <Ionicons name="chevron-forward" size={16} color={colors.textMuted} />
                </TouchableOpacity>
              ))}
            </ScrollView>
          )}
        </>
      ) : (
        <View>
          <View style={styles.selectedCard}>
            <Ionicons name="cube" size={20} color={colors.accent} />
            <Text style={styles.selectedText}>{produitSelectionne.nom}</Text>
            <TouchableOpacity onPress={() => setProduitSelectionne(null)}>
              <Ionicons name="close" size={20} color={colors.textMuted} />
            </TouchableOpacity>
          </View>

          <Text style={styles.label}>Quantité recherchée</Text>
          <TextInput
            style={styles.input}
            placeholder="10"
            placeholderTextColor={colors.textMuted}
            value={quantite}
            onChangeText={setQuantite}
            keyboardType="numeric"
          />

          <TouchableOpacity style={styles.button} onPress={handleCreer} disabled={loading}>
            {loading ? (
              <ActivityIndicator color="#000" />
            ) : (
              <>
                <Ionicons name="send-outline" size={17} color="#000" />
                <Text style={styles.buttonText}>Publier la demande</Text>
              </>
            )}
          </TouchableOpacity>
        </View>
      )}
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

  searchBar: {
    flexDirection: "row", alignItems: "center", backgroundColor: colors.surface,
    borderWidth: 1, borderColor: colors.border, borderRadius: radius.sm,
    paddingHorizontal: spacing.md, paddingVertical: 11, gap: spacing.sm, marginBottom: spacing.lg,
  },
  searchInput: { flex: 1, color: colors.textPrimary, fontSize: 14 },

  produitRow: {
    flexDirection: "row", alignItems: "center", gap: spacing.md,
    backgroundColor: colors.surface, borderRadius: radius.sm, padding: spacing.md,
    marginBottom: spacing.sm, borderWidth: 1, borderColor: colors.border,
  },
  produitRowText: { flex: 1, color: colors.textPrimary, fontSize: 14, fontWeight: "500" },

  selectedCard: {
    flexDirection: "row", alignItems: "center", gap: spacing.sm,
    backgroundColor: colors.accentSoft, borderRadius: radius.sm, padding: spacing.md,
    borderWidth: 1, borderColor: colors.accentSoftBorder, marginBottom: spacing.xl,
  },
  selectedText: { flex: 1, color: colors.accent, fontWeight: "600", fontSize: 14 },

  label: { fontSize: 13, color: colors.textSecondary, marginBottom: spacing.sm },
  input: {
    backgroundColor: colors.surfaceAlt, borderWidth: 1, borderColor: colors.borderStrong,
    borderRadius: radius.sm, padding: spacing.md, color: colors.textPrimary, marginBottom: spacing.xl, fontSize: 15,
  },

  button: {
    flexDirection: "row", backgroundColor: colors.accent, borderRadius: radius.sm, padding: spacing.md + 2,
    alignItems: "center", justifyContent: "center", gap: spacing.sm,
    ...shadow.accent,
  },
  buttonText: { color: "#000", fontWeight: "700", fontSize: 15 },
});