import { useEffect, useState } from "react";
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
import { getHistoriqueProduits, getInvestissementParBoutique, getDerniereReinitialisation, reinitialiserComptabilite, getResumeRestes, HistoriqueEntree } from "../lib/api";
import { useAuth } from "../lib/AuthContext";
import { colors, radius, spacing, shadow } from "../lib/theme";

const TYPE_LABELS: Record<string, string> = {
  creation: "Création",
  reapprovisionnement: "Réappro",
  modification: "Ajout stock",
  reste: "Reste (report)",
};

const TYPE_ICONS: Record<string, any> = {
  creation: "add-circle-outline",
  reapprovisionnement: "refresh-outline",
  modification: "trending-up-outline",
  reste: "archive-outline",
};

const TYPE_COLORS: Record<string, string> = {
  creation: colors.accent,
  reapprovisionnement: colors.accent,
  modification: colors.accent,
  reste: "#e0a83e",
};

export default function AdminHistoriqueProduitsScreen() {
  const router = useRouter();
  const [historique, setHistorique] = useState<HistoriqueEntree[]>([]);
  const [totalGeneral, setTotalGeneral] = useState(0);
  const [parBoutique, setParBoutique] = useState<{ boutiqueId: string; nom: string; total: number }[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [vue, setVue] = useState<"historique" | "resume">("resume");
  const { admin } = useAuth();
  const [derniereReinit, setDerniereReinit] = useState<string | null>(null);
  const [reinitEnCours, setReinitEnCours] = useState(false);
  const [restesTotal, setRestesTotal] = useState(0);
  const [restesParBoutique, setRestesParBoutique] = useState<{ boutiqueId: string; nom: string; nombreProduits: number; montant: number }[]>([]);
  const [restesVisibles, setRestesVisibles] = useState(false);
  const [historiqueEtendu, setHistoriqueEtendu] = useState(false);

  useEffect(() => {
    charger();
  }, []);

  async function charger() {
    setLoading(true);
    try {
      const [hist, invest, reset, restes] = await Promise.all([
        getHistoriqueProduits(),
        getInvestissementParBoutique(),
        getDerniereReinitialisation(),
        getResumeRestes(),
      ]);
      setHistorique(hist);
      setTotalGeneral(invest.totalGeneral);
      setParBoutique(invest.parBoutique);
      setDerniereReinit(reset);
      setRestesTotal(restes.montantTotal);
      setRestesParBoutique(restes.parBoutique);
    } finally {
      setLoading(false);
    }
  }
  async function rafraichir() {
    setRefreshing(true);
    await charger();
    setRefreshing(false);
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
              const { produitsMarques } = await reinitialiserComptabilite(admin.id);
              await charger();
              Alert.alert(
                "Clôturé",
                `${produitsMarques} produit(s) en stock ont été marqués comme reste. Toutes les boutiques repartent avec une caisse vide.`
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

  function formatDate(iso: string) {
    return new Date(iso).toLocaleDateString("fr-FR", {
      day: "2-digit",
      month: "2-digit",
      year: "numeric",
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
        <View style={{ flex: 1 }}>
          <Text style={styles.title}>Investissement produits</Text>
          <Text style={styles.subtitle}>Historique des achats</Text>
        </View>
        <TouchableOpacity style={styles.iconButton} onPress={rafraichir} disabled={refreshing}>
          {refreshing ? (
            <ActivityIndicator size="small" color={colors.accent} />
          ) : (
            <Ionicons name="refresh" size={20} color={colors.accent} />
          )}
        </TouchableOpacity>
      </View>

      <View style={styles.totalCard}>
        <Text style={styles.totalLabel}>
          Investissement {derniereReinit ? `depuis le ${formatDateReinit(derniereReinit)}` : "total"}
        </Text>
        <Text style={styles.totalValue}>{totalGeneral.toLocaleString("fr-FR")} Ar</Text>
        <TouchableOpacity
          style={styles.resetButton}
          onPress={handleReinitialiser}
          disabled={reinitEnCours}
        >
          {reinitEnCours ? (
            <ActivityIndicator size="small" color={colors.danger} />
          ) : (
            <>
              <Ionicons name="refresh-circle-outline" size={15} color={colors.danger} />
              <Text style={styles.resetButtonText}>Clôturer le mois</Text>
            </>
          )}
        </TouchableOpacity>
      </View>

      {restesTotal > 0 && (
        <View style={styles.resteCard}>
          <TouchableOpacity
            style={styles.resteCardHeader}
            onPress={() => setRestesVisibles(!restesVisibles)}
            activeOpacity={0.7}
          >
            <Ionicons name="archive-outline" size={16} color="#e0a83e" />
            <Text style={styles.resteCardTitle}>Stock reporté (reste)</Text>
            <View style={{ flex: 1 }} />
            <Ionicons
              name={restesVisibles ? "chevron-up" : "chevron-down"}
              size={16}
              color="#e0a83e"
            />
          </TouchableOpacity>
          <Text style={styles.resteCardTotal}>{restesTotal.toLocaleString("fr-FR")} Ar</Text>
          {!restesVisibles && (
            <Text style={styles.resteCardHint}>
              {restesParBoutique.length} boutique{restesParBoutique.length > 1 ? "s" : ""} · Toucher pour voir le détail
            </Text>
          )}
          {restesVisibles &&
            restesParBoutique.map((b) => (
              <View key={b.boutiqueId} style={styles.resteBoutiqueRow}>
                <Ionicons name="storefront-outline" size={13} color={colors.textMuted} />
                <Text style={styles.resteBoutiqueNom}>{b.nom}</Text>
                <Text style={styles.resteBoutiqueDetail}>
                  {b.nombreProduits} produit{b.nombreProduits > 1 ? "s" : ""}
                </Text>
                <Text style={styles.resteBoutiqueMontant}>{b.montant.toLocaleString("fr-FR")} Ar</Text>
              </View>
            ))}
        </View>
      )}

      <View style={styles.tabs}>
        <TouchableOpacity
          style={[styles.tab, vue === "resume" && styles.tabActive]}
          onPress={() => setVue("resume")}
        >
          <Text style={[styles.tabText, vue === "resume" && styles.tabTextActive]}>
            Par boutique
          </Text>
        </TouchableOpacity>
        <TouchableOpacity
          style={[styles.tab, vue === "historique" && styles.tabActive]}
          onPress={() => setVue("historique")}
        >
          <Text style={[styles.tabText, vue === "historique" && styles.tabTextActive]}>
            Historique
          </Text>
        </TouchableOpacity>
      </View>

      {vue === "resume" ? (
        <FlatList
          data={parBoutique}
          keyExtractor={(item) => item.boutiqueId}
          contentContainerStyle={{ paddingTop: spacing.md, paddingBottom: spacing.xxl }}
          ListEmptyComponent={
            <View style={styles.emptyBox}>
              <Ionicons name="wallet-outline" size={28} color={colors.border} />
              <Text style={styles.empty}>Aucun investissement enregistré.</Text>
            </View>
          }
          renderItem={({ item }) => (
            <View style={styles.boutiqueRow}>
              <View style={styles.boutiqueIconBox}>
                <Ionicons name="storefront-outline" size={16} color={colors.accent} />
              </View>
              <Text style={styles.boutiqueNom}>{item.nom}</Text>
              <Text style={styles.boutiqueMontant}>{item.total.toLocaleString("fr-FR")} Ar</Text>
            </View>
          )}
        />
      ) : (
        <FlatList
          data={historiqueEtendu ? historique : historique.slice(0, 5)}
          keyExtractor={(item) => item.id}
          contentContainerStyle={{ paddingTop: spacing.md, paddingBottom: spacing.xxl }}
          ListEmptyComponent={
            <View style={styles.emptyBox}>
              <Ionicons name="time-outline" size={28} color={colors.border} />
              <Text style={styles.empty}>Aucun historique pour le moment.</Text>
            </View>
          }
          ListHeaderComponent={
            historique.length > 5 ? (
              <TouchableOpacity
                style={[styles.voirToutHistorique, { marginTop: 0, marginBottom: spacing.md }]}
                onPress={() => setHistoriqueEtendu(!historiqueEtendu)}
              >
                <Text style={styles.voirToutHistoriqueText}>
                  {historiqueEtendu
                    ? "Réduire"
                    : `Voir tout l'historique (${historique.length})`}
                </Text>
                <Ionicons
                  name={historiqueEtendu ? "chevron-up" : "chevron-down"}
                  size={14}
                  color={colors.accent}
                />
              </TouchableOpacity>
            ) : null
          }
          renderItem={({ item }) => {
            const estReste = item.type === "reste";
            const couleur = TYPE_COLORS[item.type] || colors.accent;
            return (
              <View style={[styles.card, estReste && styles.cardReste]}>
                <View style={styles.cardTop}>
                  <View style={[styles.typeTag, { backgroundColor: couleur + "20" }]}>
                    <Ionicons name={TYPE_ICONS[item.type]} size={12} color={couleur} />
                    <Text style={[styles.typeText, { color: couleur }]}>{TYPE_LABELS[item.type]}</Text>
                  </View>
                  <Text style={[styles.cardMontant, estReste && { color: couleur }]}>
                    {item.montant_total.toLocaleString("fr-FR")} Ar
                  </Text>
                </View>
                <Text style={styles.cardProduit}>{item.produit_nom}</Text>
                <View style={styles.cardBottom}>
                  <Text style={styles.cardDetail}>
                    {item.boutiqueNom} · {estReste ? "" : "+"}{item.quantite_ajoutee} × {item.prix_achat_unitaire.toLocaleString("fr-FR")} Ar
                  </Text>
                  <Text style={styles.cardDate}>{formatDate(item.created_at)}</Text>
                </View>
                {estReste && (
                  <View style={styles.resteNotice}>
                    <Ionicons name="information-circle-outline" size={12} color={couleur} />
                    <Text style={[styles.resteNoticeText, { color: couleur }]}>
                      Stock reporté suite à la clôture précédente
                    </Text>
                  </View>
                )}
              </View>
            );
          }}
        />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.bg, paddingHorizontal: spacing.xl, paddingTop: 60 },
  center: { flex: 1, backgroundColor: colors.bg, justifyContent: "center", alignItems: "center" },

  header: { flexDirection: "row", alignItems: "center", gap: spacing.md, marginBottom: spacing.lg },
  backButton: {
    width: 36, height: 36, borderRadius: radius.sm, backgroundColor: colors.surface,
    borderWidth: 1, borderColor: colors.border, justifyContent: "center", alignItems: "center",
  },
  iconButton: {
    width: 36, height: 36, borderRadius: radius.sm, backgroundColor: colors.surface,
    borderWidth: 1, borderColor: colors.border, justifyContent: "center", alignItems: "center",
  },
  title: { fontSize: 17, fontWeight: "700", color: colors.textPrimary },
  subtitle: { fontSize: 12, color: colors.textSecondary, marginTop: 1 },

  totalCard: {
    backgroundColor: colors.surface, borderRadius: radius.lg, padding: spacing.xl,
    borderWidth: 1, borderColor: colors.border, marginBottom: spacing.lg,
    ...shadow.soft,
  },
  totalLabel: { fontSize: 13, color: colors.textSecondary },
  totalValue: { fontSize: 28, fontWeight: "700", color: colors.accent, marginTop: 4 },

  tabs: { flexDirection: "row", gap: spacing.sm, backgroundColor: colors.surface, borderRadius: radius.sm, padding: 4 },
  tab: { flex: 1, paddingVertical: 10, borderRadius: radius.sm - 2, alignItems: "center" },
  tabActive: { backgroundColor: colors.surfaceAlt },
  tabText: { color: colors.textMuted, fontSize: 13, fontWeight: "600" },
  tabTextActive: { color: colors.textPrimary },

  emptyBox: { alignItems: "center", marginTop: 40, gap: spacing.md },
  empty: { color: colors.textMuted, textAlign: "center", fontSize: 13 },

  boutiqueRow: {
    flexDirection: "row", alignItems: "center", gap: spacing.md,
    backgroundColor: colors.surface, borderRadius: radius.md, padding: spacing.lg,
    marginBottom: spacing.sm, borderWidth: 1, borderColor: colors.border,
  },
  boutiqueIconBox: {
    width: 34, height: 34, borderRadius: radius.sm, backgroundColor: colors.accentSoft,
    justifyContent: "center", alignItems: "center",
  },
  boutiqueNom: { flex: 1, color: colors.textPrimary, fontSize: 14, fontWeight: "600" },
  boutiqueMontant: { color: colors.accent, fontSize: 15, fontWeight: "700" },

  card: {
    backgroundColor: colors.surface, borderRadius: radius.sm + 4, padding: spacing.md + 2,
    marginBottom: spacing.sm + 2, borderWidth: 1, borderColor: colors.border,
  },
  cardTop: { flexDirection: "row", justifyContent: "space-between", alignItems: "center", marginBottom: spacing.xs },
  typeTag: {
    flexDirection: "row", alignItems: "center", gap: 4,
    backgroundColor: colors.accentSoft, paddingHorizontal: spacing.sm, paddingVertical: 3, borderRadius: radius.full,
  },
  typeText: { fontSize: 10, color: colors.accent, fontWeight: "700" },
  cardMontant: { fontSize: 14, fontWeight: "700", color: colors.textPrimary },
  cardProduit: { fontSize: 14, fontWeight: "600", color: colors.textPrimary, marginBottom: 4 },
  cardBottom: { flexDirection: "row", justifyContent: "space-between" },
  cardDetail: { fontSize: 11, color: colors.textSecondary, flex: 1 },
  cardDate: { fontSize: 10, color: colors.textMuted },

  resetButton: {
  flexDirection: "row", alignItems: "center", gap: 5, alignSelf: "flex-start",
  marginTop: spacing.md, backgroundColor: colors.dangerBgSoft, borderRadius: radius.full,
  paddingHorizontal: spacing.md, paddingVertical: 6, borderWidth: 1, borderColor: colors.dangerBg,
},
resetButtonText: { color: colors.danger, fontSize: 12, fontWeight: "600" },

cardReste: { borderColor: "#3a2e10", backgroundColor: "#1a1710" },
resteNotice: {
  flexDirection: "row", alignItems: "center", gap: 4, marginTop: spacing.sm,
  paddingTop: spacing.sm, borderTopWidth: 1, borderTopColor: "#3a2e10",
},
resteNoticeText: { fontSize: 10, fontStyle: "italic" },

resteCard: {
  backgroundColor: "#1a1710", borderRadius: radius.lg, padding: spacing.lg,
  borderWidth: 1, borderColor: "#3a2e10", marginBottom: spacing.lg,
},
resteCardHeader: { flexDirection: "row", alignItems: "center", gap: spacing.sm, marginBottom: 4 },
resteCardTitle: { fontSize: 13, color: "#e0a83e", fontWeight: "700" },
resteCardTotal: { fontSize: 22, fontWeight: "700", color: "#e0a83e", marginBottom: spacing.md },
resteCardHint: { fontSize: 11, color: colors.textMuted, fontStyle: "italic" },
resteBoutiqueRow: {
  flexDirection: "row", alignItems: "center", gap: spacing.sm,
  paddingVertical: spacing.sm, borderTopWidth: 1, borderTopColor: "#3a2e10",
},
resteBoutiqueNom: { flex: 1, fontSize: 12, color: colors.textPrimary, fontWeight: "500" },
resteBoutiqueDetail: { fontSize: 11, color: colors.textMuted },
resteBoutiqueMontant: { fontSize: 12, color: "#e0a83e", fontWeight: "700", marginLeft: spacing.sm },
voirToutHistorique: {
  flexDirection: "row", justifyContent: "center", alignItems: "center", gap: 6,
  paddingVertical: spacing.md, marginTop: spacing.sm,
  backgroundColor: colors.surface, borderRadius: radius.sm, borderWidth: 1, borderColor: colors.border,
},
voirToutHistoriqueText: { fontSize: 13, color: colors.accent, fontWeight: "600" },
});