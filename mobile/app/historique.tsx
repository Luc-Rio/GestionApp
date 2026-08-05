import { useEffect, useState } from "react";
import {
  View,
  Text,
  FlatList,
  StyleSheet,
  ActivityIndicator,
  TouchableOpacity,
} from "react-native";
import { useRouter } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import { useAuth } from "../lib/AuthContext";
import { getHistoriqueVentes } from "../lib/api";
import { colors, radius, spacing } from "../lib/theme";

interface Vente {
  id: string;
  produit_nom: string;
  quantite_vendue: number;
  prix_applique: number;
  created_at: string;
}

export default function HistoriqueScreen() {
  const { boutique } = useAuth();
  const router = useRouter();
  const [ventes, setVentes] = useState<Vente[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  useEffect(() => {
    if (boutique) {
      chargerHistorique();
    }
  }, [boutique]);

  function chargerHistorique() {
    if (!boutique) return;
    setLoading(true);
    getHistoriqueVentes(boutique.id)
      .then(setVentes)
      .finally(() => setLoading(false));
  }

  async function rafraichir() {
    if (!boutique) return;
    setRefreshing(true);
    try {
      const data = await getHistoriqueVentes(boutique.id);
      setVentes(data);
    } finally {
      setRefreshing(false);
    }
  }

  function formatDateHeure(iso: string) {
    const d = new Date(iso);
    const date = d.toLocaleDateString("fr-FR", {
      day: "2-digit",
      month: "2-digit",
      year: "numeric",
    });
    const heure = d.toLocaleTimeString("fr-FR", {
      hour: "2-digit",
      minute: "2-digit",
    });
    return `${date} à ${heure}`;
  }

  const totalGeneral = ventes.reduce((sum, v) => sum + v.quantite_vendue * v.prix_applique, 0);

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
          <Text style={styles.title}>Historique des ventes</Text>
          <Text style={styles.subtitle}>{boutique?.nom}</Text>
        </View>
      </View>

      {ventes.length > 0 && (
        <View style={styles.summaryCard}>
          <View style={styles.summaryIconCircle}>
            <Ionicons name="trending-up-outline" size={18} color={colors.accent} />
          </View>
          <View style={{ flex: 1 }}>
            <Text style={styles.summaryLabel}>{ventes.length} vente{ventes.length > 1 ? "s" : ""} au total</Text>
            <Text style={styles.summaryValue}>{totalGeneral.toLocaleString("fr-FR")} Ar</Text>
          </View>
        </View>
      )}

      <FlatList
        data={ventes}
        keyExtractor={(item) => item.id}
        contentContainerStyle={{ paddingTop: spacing.md, paddingBottom: spacing.xxl }}
        refreshing={refreshing}
        onRefresh={rafraichir}
        ListEmptyComponent={
          <View style={styles.emptyBox}>
            <Ionicons name="time-outline" size={32} color={colors.border} />
            <Text style={styles.empty}>Aucune vente enregistrée pour le moment.</Text>
          </View>
        }
        renderItem={({ item }) => (
          <View style={styles.card}>
            <View style={styles.row}>
              <Text style={styles.produitNom}>{item.produit_nom || "Produit"}</Text>
              <Text style={styles.total}>
                {(item.quantite_vendue * item.prix_applique).toLocaleString("fr-FR")} Ar
              </Text>
            </View>
            <View style={styles.rowBottom}>
              <Text style={styles.detail}>
                {item.quantite_vendue} × {item.prix_applique.toLocaleString("fr-FR")} Ar
              </Text>
              <Text style={styles.date}>{formatDateHeure(item.created_at)}</Text>
            </View>
          </View>
        )}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.bg, paddingHorizontal: spacing.xl, paddingTop: 60 },
  center: { flex: 1, backgroundColor: colors.bg, justifyContent: "center", alignItems: "center" },

  header: { flexDirection: "row", alignItems: "center", gap: spacing.md, marginBottom: spacing.lg },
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
  subtitle: { fontSize: 12, color: colors.textSecondary, marginTop: 1 },

  summaryCard: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.md,
    backgroundColor: colors.surface,
    borderRadius: radius.md,
    padding: spacing.lg,
    marginBottom: spacing.lg,
    borderWidth: 1,
    borderColor: colors.border,
  },
  summaryIconCircle: {
    width: 40,
    height: 40,
    borderRadius: radius.sm,
    backgroundColor: colors.accentSoft,
    justifyContent: "center",
    alignItems: "center",
  },
  summaryLabel: { fontSize: 12, color: colors.textSecondary },
  summaryValue: { fontSize: 20, fontWeight: "700", color: colors.accent, marginTop: 2 },

  emptyBox: { alignItems: "center", marginTop: 60, gap: spacing.md },
  empty: { color: colors.textMuted, textAlign: "center", fontSize: 13, paddingHorizontal: 40 },

  card: {
    backgroundColor: colors.surface,
    borderRadius: radius.sm + 4,
    padding: spacing.md + 2,
    marginBottom: spacing.sm + 2,
    borderWidth: 1,
    borderColor: colors.border,
  },
  row: { flexDirection: "row", justifyContent: "space-between", alignItems: "center" },
  produitNom: { fontSize: 15, fontWeight: "600", color: colors.textPrimary, flexShrink: 1 },
  total: { fontSize: 15, fontWeight: "700", color: colors.accent },
  rowBottom: {
    flexDirection: "row",
    justifyContent: "space-between",
    marginTop: 6,
  },
  detail: { fontSize: 12, color: colors.textSecondary },
  date: { fontSize: 12, color: colors.textMuted },
});