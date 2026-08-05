import { useEffect, useState } from "react";
import {
  View,
  Text,
  ScrollView,
  StyleSheet,
  ActivityIndicator,
  TouchableOpacity,
  Dimensions,
  Alert,
} from "react-native";
import { useRouter } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import { BarChart } from "react-native-chart-kit";
import { getStatistiquesParBoutique, getDerniereReinitialisation, reinitialiserComptabilite } from "../lib/api";
import { useAuth } from "../lib/AuthContext";
import { colors, radius, spacing, shadow } from "../lib/theme";

interface StatBoutique {
  boutiqueId: string;
  nom: string;
  chiffreAffaires: number;
  cout: number;
  marge: number;
  nombreVentes: number;
}

const screenWidth = Dimensions.get("window").width;

export default function AdminStatsScreen() {
  const router = useRouter();
  const [stats, setStats] = useState<StatBoutique[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const { admin } = useAuth();
  const [derniereReinit, setDerniereReinit] = useState<string | null>(null);
  const [reinitEnCours, setReinitEnCours] = useState(false);

  useEffect(() => {
    charger();
  }, []);

  function charger() {
    setLoading(true);
    Promise.all([getStatistiquesParBoutique(), getDerniereReinitialisation()])
      .then(([s, reset]) => {
        setStats(s);
        setDerniereReinit(reset);
      })
      .finally(() => setLoading(false));
  }

  function handleReinitialiser() {
    Alert.alert(
      "Clôturer le mois",
      "Cette action va :\n\n• Archiver le stock restant de chaque boutique\n• Réinitialiser les statistiques de vente à zéro\n• Vider l'historique des ventes visible par chaque boutique\n\nRien n'est supprimé définitivement, tout reste consultable dans l'historique admin. Continuer ?",
      [
        { text: "Annuler", style: "cancel" },
        {
          text: "Clôturer",
          style: "destructive",
          onPress: async () => {
            if (!admin) return;
            setReinitEnCours(true);
            try {
              await reinitialiserComptabilite(admin.id);
              charger();
              Alert.alert(
                "Clôturé",
                "Toutes les boutiques repartent avec une caisse vide et un historique de vente réinitialisé."
              );
            } catch (e) {
              Alert.alert("Erreur", String(e));
            } finally {
              setReinitEnCours(false);
            }
          },
        },
      ]
    );
  }

  function formatDateReinit(iso: string) {
    return new Date(iso).toLocaleDateString("fr-FR", { day: "2-digit", month: "long", year: "numeric" });
  }

  async function rafraichir() {
    setRefreshing(true);
    try {
      const data = await getStatistiquesParBoutique();
      setStats(data);
    } finally {
      setRefreshing(false);
    }
  }

  if (loading) {
    return (
      <View style={styles.center}>
        <ActivityIndicator color={colors.accent} />
      </View>
    );
  }

  const totalCA = stats.reduce((sum, s) => sum + s.chiffreAffaires, 0);
  const totalCout = stats.reduce((sum, s) => sum + s.cout, 0);
  const totalMarge = stats.reduce((sum, s) => sum + s.marge, 0);

  // Nom court pour l'axe du graphique (max 10 caractères)
  const labels = stats.map((s) => {
  const nomCourt = s.nom.replace(/^Boutique\s+/i, "");
  return nomCourt.length > 12 ? nomCourt.slice(0, 11) + "…" : nomCourt;
    });
  const dataCA = stats.map((s) => s.chiffreAffaires);

  const hasData = stats.some((s) => s.chiffreAffaires > 0);

  return (
    <ScrollView
    style={styles.container}
    contentContainerStyle={{ paddingBottom: 40 }}
    >
      <View style={styles.header}>
        <TouchableOpacity
          onPress={() => (router.canGoBack() ? router.back() : router.replace("/"))}
          style={styles.backButton}
        >
          <Ionicons name="chevron-back" size={22} color={colors.textPrimary} />
        </TouchableOpacity>
        <View style={{ flex: 1 }}>
          <Text style={styles.title}>Statistiques</Text>
          <Text style={styles.subtitle}>Toutes boutiques</Text>
        </View>
        <TouchableOpacity
          style={styles.iconButton}
          onPress={() => router.push("/admin-historique-produits")}
        >
          <Ionicons name="wallet-outline" size={20} color={colors.accent} />
        </TouchableOpacity>
        <TouchableOpacity style={styles.iconButton} onPress={rafraichir} disabled={refreshing}>
          {refreshing ? (
            <ActivityIndicator size="small" color={colors.accent} />
          ) : (
            <Ionicons name="refresh" size={20} color={colors.accent} />
          )}
        </TouchableOpacity>
      </View>

      {/* Résumé global */}
      <View style={styles.summaryRow}>
        <View style={styles.summaryCard}>
          <Text style={styles.summaryLabel}>
            Chiffre d'affaires {derniereReinit ? `depuis le ${formatDateReinit(derniereReinit)}` : ""}
          </Text>
          <Text style={styles.summaryValue}>{totalCA.toLocaleString("fr-FR")} Ar</Text>
          <TouchableOpacity
            style={styles.resetButtonStats}
            onPress={handleReinitialiser}
            disabled={reinitEnCours}
          >
            {reinitEnCours ? (
              <ActivityIndicator size="small" color={colors.danger} />
            ) : (
              <>
                <Ionicons name="refresh-circle-outline" size={15} color={colors.danger} />
                <Text style={styles.resetButtonStatsText}>Clôturer le mois</Text>
              </>
            )}
          </TouchableOpacity>
        </View>
      </View>
      <View style={styles.summaryRowDouble}>
        <View style={[styles.summaryCard, styles.summaryCardSmall]}>
          <Text style={styles.summaryLabelSmall}>Coût (prix de revient)</Text>
          <Text style={styles.summaryValueSmall}>{totalCout.toLocaleString("fr-FR")} Ar</Text>
        </View>
        <View style={[styles.summaryCard, styles.summaryCardSmall]}>
          <Text style={styles.summaryLabelSmall}>Marge</Text>
          <Text style={[styles.summaryValueSmall, { color: colors.accent }]}>
            {totalMarge.toLocaleString("fr-FR")} Ar
          </Text>
        </View>
      </View>

      {/* Graphique */}
      {hasData ? (
        <View style={styles.chartCard}>
          <Text style={styles.sectionLabel}>Chiffre d'affaires par boutique</Text>
          <BarChart
            data={{
              labels,
              datasets: [{ data: dataCA }],
            }}
            width={screenWidth - spacing.xl * 2 - spacing.lg * 2}
            height={220}
            yAxisLabel=""
            yAxisSuffix=""
            fromZero
            showValuesOnTopOfBars
            chartConfig={{
              backgroundColor: colors.surface,
              backgroundGradientFrom: colors.surface,
              backgroundGradientTo: colors.surface,
              decimalPlaces: 0,
              color: () => colors.accent,
              labelColor: () => colors.textSecondary,
              propsForBackgroundLines: { stroke: colors.border },
              barPercentage: 0.6,
            }}
            style={{ marginLeft: -spacing.lg }}
          />
        </View>
      ) : (
        <View style={styles.emptyBox}>
          <Ionicons name="bar-chart-outline" size={32} color={colors.border} />
          <Text style={styles.empty}>Aucune vente enregistrée pour le moment.</Text>
        </View>
      )}

      {/* Détail par boutique */}
      <Text style={styles.sectionLabel}>Détail par boutique</Text>
      {stats.map((s) => (
        <View key={s.boutiqueId} style={styles.boutiqueCard}>
          <View style={styles.boutiqueHeader}>
            <Ionicons name="storefront-outline" size={16} color={colors.textSecondary} />
            <Text style={styles.boutiqueNom}>{s.nom}</Text>
            <Text style={styles.boutiqueVentes}>{s.nombreVentes} vente{s.nombreVentes > 1 ? "s" : ""}</Text>
          </View>
          <View style={styles.boutiqueStatsRow}>
            <View style={styles.boutiqueStat}>
              <Text style={styles.boutiqueStatLabel}>CA</Text>
              <Text style={styles.boutiqueStatValue}>{s.chiffreAffaires.toLocaleString("fr-FR")} Ar</Text>
            </View>
            <View style={styles.boutiqueStat}>
              <Text style={styles.boutiqueStatLabel}>Coût</Text>
              <Text style={styles.boutiqueStatValue}>{s.cout.toLocaleString("fr-FR")} Ar</Text>
            </View>
            <View style={styles.boutiqueStat}>
              <Text style={styles.boutiqueStatLabel}>Marge</Text>
              <Text style={[styles.boutiqueStatValue, { color: colors.accent }]}>
                {s.marge.toLocaleString("fr-FR")} Ar
              </Text>
            </View>
          </View>
        </View>
      ))}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.bg, paddingHorizontal: spacing.xl, paddingTop: 60 },
  center: { flex: 1, backgroundColor: colors.bg, justifyContent: "center", alignItems: "center" },

  header: { flexDirection: "row", alignItems: "center", gap: spacing.md, marginBottom: spacing.xl },
  backButton: {
    width: 36, height: 36, borderRadius: radius.sm, backgroundColor: colors.surface,
    borderWidth: 1, borderColor: colors.border, justifyContent: "center", alignItems: "center",
  },
  iconButton: {
    width: 36, height: 36, borderRadius: radius.sm, backgroundColor: colors.surface,
    borderWidth: 1, borderColor: colors.border, justifyContent: "center", alignItems: "center",
  },
  title: { fontSize: 18, fontWeight: "700", color: colors.textPrimary },
  subtitle: { fontSize: 12, color: colors.textSecondary, marginTop: 1 },

  summaryRow: { marginBottom: spacing.md },
  summaryRowDouble: { flexDirection: "row", gap: spacing.md, marginBottom: spacing.xl },
  summaryCard: {
    backgroundColor: colors.surface, borderRadius: radius.md, padding: spacing.lg,
    borderWidth: 1, borderColor: colors.border,
  },
  summaryCardSmall: { flex: 1 },
  summaryLabel: { fontSize: 13, color: colors.textSecondary },
  summaryValue: { fontSize: 26, fontWeight: "700", color: colors.accent, marginTop: 4 },
  summaryLabelSmall: { fontSize: 12, color: colors.textSecondary },
  summaryValueSmall: { fontSize: 17, fontWeight: "700", color: colors.textPrimary, marginTop: 4 },

  chartCard: {
    backgroundColor: colors.surface, borderRadius: radius.lg, padding: spacing.lg,
    borderWidth: 1, borderColor: colors.border, marginBottom: spacing.xl,
    ...shadow.soft,
  },

  sectionLabel: { fontSize: 13, color: colors.textSecondary, fontWeight: "600", marginBottom: spacing.md },

  emptyBox: { alignItems: "center", marginVertical: 40, gap: spacing.md },
  empty: { color: colors.textMuted, textAlign: "center", fontSize: 13 },

  boutiqueCard: {
    backgroundColor: colors.surface, borderRadius: radius.md, padding: spacing.lg,
    marginBottom: spacing.sm + 2, borderWidth: 1, borderColor: colors.border,
  },
  boutiqueHeader: { flexDirection: "row", alignItems: "center", gap: spacing.sm, marginBottom: spacing.md },
  boutiqueNom: { fontSize: 14, fontWeight: "600", color: colors.textPrimary, flex: 1 },
  boutiqueVentes: { fontSize: 11, color: colors.textMuted },
  boutiqueStatsRow: { flexDirection: "row", justifyContent: "space-between" },
  boutiqueStat: { alignItems: "flex-start" },
  boutiqueStatLabel: { fontSize: 11, color: colors.textMuted },
  boutiqueStatValue: { fontSize: 14, fontWeight: "700", color: colors.textPrimary, marginTop: 2 },
  resetButtonStats: {
  flexDirection: "row", alignItems: "center", gap: 5, alignSelf: "flex-start",
  marginTop: spacing.md, backgroundColor: colors.dangerBgSoft, borderRadius: radius.full,
  paddingHorizontal: spacing.md, paddingVertical: 6, borderWidth: 1, borderColor: colors.dangerBg,
  },
  resetButtonStatsText: { color: colors.danger, fontSize: 12, fontWeight: "600" },
});