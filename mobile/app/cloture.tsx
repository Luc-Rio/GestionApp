import { useEffect, useState, useMemo } from "react";
import {
  View,
  Text,
  FlatList,
  StyleSheet,
  ActivityIndicator,
  TouchableOpacity,
  Alert,
} from "react-native";
import { useRouter } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import { useAuth } from "../lib/AuthContext";
import { getVentesDuJour, cloturerJournee } from "../lib/api";
import { colors, radius, spacing, shadow } from "../lib/theme";

interface Vente {
  id: string;
  produit_nom: string;
  quantite_vendue: number;
  prix_applique: number;
  created_at: string;
}

export default function ClotureScreen() {
  const { boutique } = useAuth();
  const router = useRouter();
  const [ventes, setVentes] = useState<Vente[]>([]);
  const [loading, setLoading] = useState(true);
  const [cloture, setCloture] = useState(false);

  useEffect(() => {
    if (boutique) {
      getVentesDuJour(boutique.id)
        .then(setVentes)
        .finally(() => setLoading(false));
    }
  }, [boutique]);

  const total = useMemo(
    () => ventes.reduce((sum, v) => sum + v.quantite_vendue * v.prix_applique, 0),
    [ventes]
  );

  const nombreArticles = useMemo(
    () => ventes.reduce((sum, v) => sum + v.quantite_vendue, 0),
    [ventes]
  );

  function confirmerCloture() {
    if (ventes.length === 0) {
      Alert.alert("Aucune vente", "Il n'y a aucune vente à clôturer aujourd'hui.");
      return;
    }

    Alert.alert(
      "Clôturer la journée",
      `Confirmer la clôture avec un total de ${total.toLocaleString("fr-FR")} Ar ?`,
      [
        { text: "Annuler", style: "cancel" },
        {
          text: "Confirmer",
          onPress: async () => {
            setCloture(true);
            try {
              await cloturerJournee(boutique!.id, total, nombreArticles);
              Alert.alert("Journée clôturée", "La facture a été enregistrée.", [
                { text: "OK", onPress: () => router.back() },
              ]);
            } catch (e) {
              Alert.alert("Erreur", String(e));
            } finally {
              setCloture(false);
            }
          },
        },
      ]
    );
  }

  function formatHeure(iso: string) {
    return new Date(iso).toLocaleTimeString("fr-FR", {
      hour: "2-digit",
      minute: "2-digit",
    });
  }

  if (loading) {
    return (
      <View style={styles.center}>
        <ActivityIndicator color={colors.accent} />
      </View>
    );
  }

  return (
    <View style={styles.container}>
      <View style={styles.header}>
        <TouchableOpacity
          onPress={() => (router.canGoBack() ? router.back() : router.replace("/"))}
          style={styles.backButton}
        >
          <Ionicons name="chevron-back" size={22} color={colors.textPrimary} />
        </TouchableOpacity>
        <View>
          <Text style={styles.title}>Clôture de journée</Text>
          <Text style={styles.subtitle}>
            {new Date().toLocaleDateString("fr-FR", {
              weekday: "long",
              day: "2-digit",
              month: "long",
            })}
          </Text>
        </View>
      </View>

      <View style={styles.summaryCard}>
        <View style={styles.summaryRow}>
          <View style={styles.summaryItem}>
            <Ionicons name="receipt-outline" size={16} color={colors.textMuted} />
            <Text style={styles.summaryLabel}>Ventes enregistrées</Text>
          </View>
          <Text style={styles.summaryValue}>{ventes.length}</Text>
        </View>
        <View style={styles.summaryRow}>
          <View style={styles.summaryItem}>
            <Ionicons name="cube-outline" size={16} color={colors.textMuted} />
            <Text style={styles.summaryLabel}>Articles vendus</Text>
          </View>
          <Text style={styles.summaryValue}>{nombreArticles}</Text>
        </View>
        <View style={styles.divider} />
        <View style={styles.summaryRow}>
          <Text style={styles.totalLabel}>Total du jour</Text>
          <Text style={styles.totalValue}>{total.toLocaleString("fr-FR")} Ar</Text>
        </View>
      </View>

      <Text style={styles.sectionLabel}>Détail des ventes</Text>

      <FlatList
        data={ventes}
        keyExtractor={(item) => item.id}
        contentContainerStyle={{ paddingBottom: 100 }}
        ListEmptyComponent={
          <View style={styles.emptyBox}>
            <Ionicons name="receipt-outline" size={28} color={colors.border} />
            <Text style={styles.empty}>Aucune vente enregistrée aujourd'hui.</Text>
          </View>
        }
        renderItem={({ item }) => (
          <View style={styles.venteRow}>
            <Text style={styles.venteNom}>{item.produit_nom || "Produit"}</Text>
            <Text style={styles.venteDetail}>
              {item.quantite_vendue} × {item.prix_applique.toLocaleString("fr-FR")} Ar
            </Text>
            <Text style={styles.venteHeure}>{formatHeure(item.created_at)}</Text>
          </View>
        )}
      />

      <TouchableOpacity
        style={[styles.clotureButton, ventes.length === 0 && styles.clotureButtonDisabled]}
        onPress={confirmerCloture}
        disabled={cloture || ventes.length === 0}
      >
        {cloture ? (
          <ActivityIndicator color="#000" />
        ) : (
          <>
            <Ionicons name="lock-closed-outline" size={17} color="#000" />
            <Text style={styles.clotureButtonText}>Clôturer la journée</Text>
          </>
        )}
      </TouchableOpacity>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.bg, paddingHorizontal: spacing.xl, paddingTop: 60 },
  center: { flex: 1, backgroundColor: colors.bg, justifyContent: "center", alignItems: "center" },

  header: { flexDirection: "row", alignItems: "center", gap: spacing.md, marginBottom: spacing.xl },
  backButton: {
    width: 36,
    height: 36,
    borderRadius: radius.sm,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    justifyContent: "center",
    alignItems: "center",
  },
  title: { fontSize: 18, fontWeight: "700", color: colors.textPrimary },
  subtitle: { fontSize: 12, color: colors.textSecondary, marginTop: 1, textTransform: "capitalize" },

  summaryCard: {
    backgroundColor: colors.surface,
    borderRadius: radius.lg,
    padding: spacing.xl,
    borderWidth: 1,
    borderColor: colors.border,
    marginBottom: spacing.xl,
    ...shadow.soft,
  },
  summaryRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: spacing.sm + 2,
  },
  summaryItem: { flexDirection: "row", alignItems: "center", gap: spacing.sm },
  summaryLabel: { fontSize: 13, color: colors.textSecondary },
  summaryValue: { fontSize: 14, color: colors.textPrimary, fontWeight: "600" },
  divider: { height: 1, backgroundColor: colors.border, marginVertical: spacing.sm },
  totalLabel: { fontSize: 14, color: colors.textSecondary },
  totalValue: { fontSize: 26, color: colors.accent, fontWeight: "700" },

  sectionLabel: { fontSize: 13, color: colors.textSecondary, marginBottom: spacing.md, fontWeight: "600" },

  emptyBox: { alignItems: "center", marginTop: 40, gap: spacing.md },
  empty: { color: colors.textMuted, textAlign: "center", fontSize: 13 },

  venteRow: {
    flexDirection: "row",
    alignItems: "center",
    paddingVertical: spacing.sm + 2,
    borderBottomWidth: 1,
    borderBottomColor: colors.surfaceAlt,
  },
  venteNom: { flex: 1, color: colors.textPrimary, fontSize: 13, fontWeight: "500" },
  venteDetail: { color: colors.textSecondary, fontSize: 12, marginRight: spacing.md },
  venteHeure: { color: colors.textMuted, fontSize: 11 },

  clotureButton: {
    position: "absolute",
    bottom: 30,
    left: spacing.xl,
    right: spacing.xl,
    flexDirection: "row",
    backgroundColor: colors.accent,
    borderRadius: radius.sm + 2,
    paddingVertical: spacing.md + 3,
    alignItems: "center",
    justifyContent: "center",
    gap: spacing.sm,
    ...shadow.accent,
  },
  clotureButtonDisabled: { backgroundColor: colors.borderStrong, shadowOpacity: 0 },
  clotureButtonText: { color: "#000", fontWeight: "700", fontSize: 15 },
});