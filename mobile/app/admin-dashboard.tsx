import { useEffect, useState, useMemo } from "react";
import {
  View,
  Text,
  SectionList,
  FlatList,
  StyleSheet,
  ActivityIndicator,
  TouchableOpacity,
  TextInput,
  Alert,
} from "react-native";
import { useRouter } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import { useAuth } from "../lib/AuthContext";
import { getAllBoutiques, getAllProduits, getPredictionsStock, PredictionProduit, AchatPrevu } from "../lib/api";
import { supabase } from "../lib/supabase";
import { colors, radius, spacing, shadow } from "../lib/theme";

const BAR_COLORS = ["#8DC63F", "#4FC3D9", "#E0A83E", "#E06CA8", "#6C8FE0", "#D96C6C", "#9E6CE0", "#6CE0A8"];

const URGENCE_CONFIG = {
  critique: { couleur: colors.danger, bg: colors.dangerBgSoft, label: "Critique" },
  attention: { couleur: "#e0a83e", bg: "#3a2e10", label: "À surveiller" },
  normal: { couleur: colors.accent, bg: colors.accentSoft, label: "Stable" },
  stable: { couleur: colors.textMuted, bg: colors.surfaceAlt, label: "Stable" },
};

interface Boutique {
  id: string;
  nom: string;
  identifiant: string;
  actif: boolean;
}

interface ProduitAvecBoutique {
  id: string;
  nom: string;
  prix_achat: number;
  prix_vente: number;
  quantite: number;
  seuil_alerte: number;
  boutique_id: string;
  photo_url: string | null;
  boutiques: { nom: string } | null;
}

export default function AdminDashboardScreen() {
  const { admin, loading: authLoading, setAdmin } = useAuth();
  const router = useRouter();
  const [boutiques, setBoutiques] = useState<Boutique[]>([]);
  const [produits, setProduits] = useState<ProduitAvecBoutique[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [onglet, setOnglet] = useState<"boutiques" | "produits">("boutiques");
  const [recherche, setRecherche] = useState("");

  const [predictions, setPredictions] = useState<PredictionProduit[]>([]);
  const [predictionsEtendues, setPredictionsEtendues] = useState(false);
  const [achatsPrevus, setAchatsPrevus] = useState<AchatPrevu[]>([]);
  const [achatsEtendus, setAchatsEtendus] = useState(false);

  useEffect(() => {
    if (!authLoading && !admin) {
      router.replace("/admin-login");
      return;
    }
    if (admin) {
      chargerDonnees();
    }
  }, [admin, authLoading]);

  useEffect(() => {
    if (!admin) return;

    const canal = supabase
      .channel("admin-dashboard-realtime")
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "produits" },
        async () => {
          const p = await getAllProduits();
          setProduits(p as ProduitAvecBoutique[]);
        }
      )
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "boutiques" },
        async () => {
          const b = await getAllBoutiques();
          setBoutiques(b);
        }
      )
      .subscribe();

    return () => {
      supabase.removeChannel(canal);
    };
  }, [admin]);

  function chargerDonnees() {
    setLoading(true);
    Promise.all([getAllBoutiques(), getAllProduits(), getPredictionsStock()])
      .then(([b, p, pred]) => {
        setBoutiques(b);
        setProduits(p as ProduitAvecBoutique[]);
        setPredictions(pred.produits.slice(0, 5));
        setAchatsPrevus(pred.achatsPrevus);
      })
      .finally(() => setLoading(false));
  }

  async function rafraichir() {
    setRefreshing(true);
    try {
      const [b, p, pred] = await Promise.all([getAllBoutiques(), getAllProduits(), getPredictionsStock()]);
      setBoutiques(b);
      setProduits(p as ProduitAvecBoutique[]);
      setPredictions(pred.produits.slice(0, 5));
      setAchatsPrevus(pred.achatsPrevus);
    } finally {
      setRefreshing(false);
    }
  }

  function handleDeconnexion() {
    Alert.alert("Déconnexion", "Voulez-vous vraiment vous déconnecter ?", [
      { text: "Annuler", style: "cancel" },
      {
        text: "Déconnexion",
        style: "destructive",
        onPress: async () => {
          await supabase.auth.signOut();
          setAdmin(null);
          router.replace("/");
        },
      },
    ]);
  }

  const stockFaibleCount = useMemo(
    () => produits.filter((p) => p.quantite <= p.seuil_alerte).length,
    [produits]
  );

  const nombreProduitsDistincts = useMemo(() => {
    const noms = new Set(produits.map((p) => p.nom));
    return noms.size;
  }, [produits]);

  const sections = useMemo(() => {
    const filtres = recherche.trim()
      ? produits.filter((p) => p.nom.toLowerCase().includes(recherche.toLowerCase().trim()))
      : produits;

    const groupes = new Map<string, { nom: string; data: ProduitAvecBoutique[] }>();

    filtres.forEach((p) => {
      const nomBoutique = p.boutiques?.nom ?? "Boutique inconnue";
      if (!groupes.has(p.boutique_id)) {
        groupes.set(p.boutique_id, { nom: nomBoutique, data: [] });
      }
      groupes.get(p.boutique_id)!.data.push(p);
    });

    return Array.from(groupes.values())
      .sort((a, b) => a.nom.localeCompare(b.nom))
      .map((g) => ({ title: g.nom, data: g.data }));
  }, [produits, recherche]);

  const maxAchat = useMemo(
    () => Math.max(...achatsPrevus.map((a) => a.quantitePredite), 1),
    [achatsPrevus]
  );

  if (authLoading || loading) {
    return (
      <View style={styles.center}>
        <ActivityIndicator color={colors.accent} />
      </View>
    );
  }

  const boutiquesActives = boutiques.filter((b) => b.actif).length;

  // Contenu affiché au-dessus de la liste, qui défile avec elle
  const renderListHeader = () => (
    <View>
      <View style={styles.statsRow}>
        <View style={styles.statCard}>
          <View style={styles.statIconCircle}>
            <Ionicons name="storefront-outline" size={18} color={colors.accent} />
          </View>
          <Text style={styles.statValue}>{boutiques.length}</Text>
          <Text style={styles.statLabel}>
            Boutiques {boutiquesActives > 0 && `(${boutiquesActives} active${boutiquesActives > 1 ? "s" : ""})`}
          </Text>
        </View>
        <TouchableOpacity
          style={styles.statCard}
          onPress={() => router.push("/admin-produits-uniques")}
        >
          <View style={styles.statIconCircle}>
            <Ionicons name="cube-outline" size={18} color={colors.accent} />
          </View>
          <Text style={styles.statValue}>{nombreProduitsDistincts}</Text>
          <Text style={styles.statLabel}>Produits différents</Text>
        </TouchableOpacity>
      </View>

      {achatsPrevus.length > 0 && (
        <View style={styles.chartCard}>
          <View style={styles.chartHeaderRow}>
            <View style={styles.chartHeader}>
              <Ionicons name="cart-outline" size={16} color={colors.accent} />
              <Text style={styles.sectionLabel}>Achats prévus — mois prochain</Text>
            </View>
            {achatsPrevus.length > 4 && (
              <TouchableOpacity
                style={styles.voirPlusButton}
                onPress={() => setAchatsEtendus(!achatsEtendus)}
              >
                <Text style={styles.voirPlusText}>
                  {achatsEtendus ? "Réduire" : `+${achatsPrevus.length - 4}`}
                </Text>
                <Ionicons
                  name={achatsEtendus ? "chevron-up" : "chevron-down"}
                  size={12}
                  color={colors.accent}
                />
              </TouchableOpacity>
            )}
          </View>
          <Text style={styles.chartSubLabel}>
            Estimation basée sur le rythme de vente des 30 derniers jours
          </Text>
          {(achatsEtendus ? achatsPrevus : achatsPrevus.slice(0, 4)).map((a, i) => {
            const couleur = BAR_COLORS[i % BAR_COLORS.length];
            const largeur = Math.max((a.quantitePredite / maxAchat) * 100, 6);
            return (
              <View key={a.produitNom} style={styles.barRow}>
                <Text style={styles.barLabel} numberOfLines={1}>{a.produitNom}</Text>
                <View style={styles.barTrack}>
                  <View style={[styles.barFill, { width: `${largeur}%`, backgroundColor: couleur }]} />
                </View>
                <Text style={[styles.barValue, { color: couleur }]}>
                  {a.quantitePredite}/{a.stockActuel}
                </Text>
              </View>
            );
          })}
          {!achatsEtendus && achatsPrevus.length > 4 && (
            <TouchableOpacity
              style={styles.voirToutBar}
              onPress={() => setAchatsEtendus(true)}
            >
              <Text style={styles.voirToutBarText}>
                Voir {achatsPrevus.length - 4} produit{achatsPrevus.length - 4 > 1 ? "s" : ""} de plus
              </Text>
              <Ionicons name="chevron-down" size={13} color={colors.accent} />
            </TouchableOpacity>
          )}
        </View>
      )}

      {predictions.length > 0 && (
        <View style={{ marginBottom: spacing.lg }}>
          <View style={styles.predictionHeaderRow}>
            <Text style={styles.sectionLabel}>Produits à surveiller</Text>
            {predictions.length > 3 && (
              <TouchableOpacity onPress={() => setPredictionsEtendues(!predictionsEtendues)}>
                <Text style={styles.voirPlusText}>
                  {predictionsEtendues ? "Voir moins" : `Voir tout (${predictions.length})`}
                </Text>
              </TouchableOpacity>
            )}
          </View>
          {(predictionsEtendues ? predictions : predictions.slice(0, 3)).map((p) => {
            const config = URGENCE_CONFIG[p.urgence];
            return (
              <View key={p.produitNom} style={styles.predictionRow}>
                <View style={[styles.predictionDot, { backgroundColor: config.couleur }]} />
                <Text style={styles.predictionNom} numberOfLines={1}>{p.produitNom}</Text>
                <View style={[styles.predictionPill, { backgroundColor: config.bg }]}>
                  <Text style={[styles.predictionPillText, { color: config.couleur }]}>
                    {p.joursRestants === 0 ? "Épuisé" : `${p.joursRestants}j`}
                  </Text>
                </View>
              </View>
            );
          })}
        </View>
      )}

      <View style={styles.tabs}>
        <TouchableOpacity
          style={[styles.tab, onglet === "boutiques" && styles.tabActive]}
          onPress={() => setOnglet("boutiques")}
        >
          <Text style={[styles.tabText, onglet === "boutiques" && styles.tabTextActive]}>
            Boutiques
          </Text>
        </TouchableOpacity>
        <TouchableOpacity
          style={[styles.tab, onglet === "produits" && styles.tabActive]}
          onPress={() => setOnglet("produits")}
        >
          <Text style={[styles.tabText, onglet === "produits" && styles.tabTextActive]}>
            Produits
          </Text>
        </TouchableOpacity>
      </View>

      {onglet === "produits" && (
        <View style={styles.searchBar}>
          <Ionicons name="search" size={17} color={colors.textMuted} />
          <TextInput
            style={styles.searchInput}
            placeholder="Rechercher un produit"
            placeholderTextColor={colors.textMuted}
            value={recherche}
            onChangeText={setRecherche}
          />
          {recherche.length > 0 && (
            <TouchableOpacity onPress={() => setRecherche("")}>
              <Ionicons name="close-circle" size={17} color={colors.textMuted} />
            </TouchableOpacity>
          )}
        </View>
      )}
    </View>
  );

  return (
    <View style={styles.container}>
      {/* Header fixe */}
      <View style={styles.header}>
        <TouchableOpacity
          style={styles.headerLeft}
          onLongPress={() => router.push("/super-admin")}
          delayLongPress={2000}
        >
          <View style={styles.adminBadge}>
            <Ionicons name="shield-checkmark" size={14} color={colors.accent} />
          </View>
          <View>
            <Text style={styles.title}>Administration</Text>
            <Text style={styles.subtitle}>{admin?.nom}</Text>
          </View>
        </TouchableOpacity>
        <View style={styles.headerActions}>
          <TouchableOpacity
            style={styles.iconButton}
            onPress={() => router.push("/admin-stock-faible")}
          >
            <Ionicons name="notifications-outline" size={20} color={colors.accent} />
            {stockFaibleCount > 0 && (
              <View style={styles.notifBadge}>
                <Text style={styles.notifBadgeText}>
                  {stockFaibleCount > 9 ? "9+" : stockFaibleCount}
                </Text>
              </View>
            )}
          </TouchableOpacity>
          <TouchableOpacity
            style={styles.iconButton}
            onPress={() => router.push("/admin-stats")}
          >
            <Ionicons name="bar-chart-outline" size={20} color={colors.accent} />
          </TouchableOpacity>
          <TouchableOpacity
            style={styles.iconButton}
            onPress={rafraichir}
            disabled={refreshing}
          >
            {refreshing ? (
              <ActivityIndicator size="small" color={colors.accent} />
            ) : (
              <Ionicons name="refresh" size={20} color={colors.accent} />
            )}
          </TouchableOpacity>
          <TouchableOpacity style={styles.logoutButton} onPress={handleDeconnexion}>
            <Ionicons name="log-out-outline" size={22} color={colors.danger} />
          </TouchableOpacity>
        </View>
      </View>

      {/* Contenu défilant */}
      {onglet === "boutiques" ? (
        <FlatList
          data={boutiques}
          keyExtractor={(item) => item.id}
          contentContainerStyle={{ paddingBottom: 100 }}
          refreshing={refreshing}
          onRefresh={rafraichir}
          ListHeaderComponent={renderListHeader}
          ListEmptyComponent={
            <View style={styles.emptyBox}>
              <Ionicons name="storefront-outline" size={32} color={colors.border} />
              <Text style={styles.empty}>Aucune boutique pour le moment.</Text>
            </View>
          }
          renderItem={({ item }) => (
            <TouchableOpacity
              style={styles.row}
              onPress={() =>
                router.push({
                  pathname: "/admin-boutique-edit",
                  params: {
                    id: item.id,
                    nom: item.nom,
                    actif: String(item.actif),
                    identifiant: item.identifiant,
                  },
                })
              }
            >
              <View
                style={[
                  styles.dot,
                  { backgroundColor: item.actif ? colors.accent : colors.danger },
                ]}
              />
              <Text style={styles.rowText}>{item.nom}</Text>
              <View
                style={[
                  styles.statusPill,
                  { backgroundColor: item.actif ? colors.accentSoft : colors.dangerBgSoft },
                ]}
              >
                <Text
                  style={[
                    styles.statusPillText,
                    { color: item.actif ? colors.accent : colors.danger },
                  ]}
                >
                  {item.actif ? "Active" : "Inactive"}
                </Text>
              </View>
              <Ionicons name="chevron-forward" size={14} color={colors.textMuted} />
            </TouchableOpacity>
          )}
        />
      ) : (
        <SectionList
          sections={sections}
          keyExtractor={(item) => item.id}
          contentContainerStyle={{ paddingBottom: 100 }}
          refreshing={refreshing}
          onRefresh={rafraichir}
          stickySectionHeadersEnabled={false}
          ListHeaderComponent={renderListHeader}
          ListEmptyComponent={
            <View style={styles.emptyBox}>
              <Ionicons name="cube-outline" size={32} color={colors.border} />
              <Text style={styles.empty}>
                {recherche ? "Aucun produit ne correspond." : "Aucun produit pour le moment."}
              </Text>
            </View>
          }
          renderSectionHeader={({ section }) => (
            <View style={styles.sectionHeader}>
              <Ionicons name="storefront-outline" size={13} color={colors.accent} />
              <Text style={styles.sectionHeaderText}>{section.title}</Text>
              <Text style={styles.sectionHeaderCount}>{section.data.length}</Text>
            </View>
          )}
          renderItem={({ item }) => (
            <TouchableOpacity
              style={styles.card}
              onPress={() =>
                router.push({
                  pathname: "/admin-produit-edit",
                  params: {
                    id: item.id,
                    nom: item.nom,
                    prixAchat: String(item.prix_achat),
                    prixVente: String(item.prix_vente),
                    quantite: String(item.quantite),
                    seuilAlerte: String(item.seuil_alerte),
                    boutiqueNom: item.boutiques?.nom ?? "",
                    photoUrl: item.photo_url ?? "",
                  },
                })
              }
            >
              <View style={styles.cardTop}>
                <Text style={styles.rowText}>{item.nom}</Text>
                <Text style={styles.rowPrix}>
                  {item.prix_vente.toLocaleString("fr-FR")} Ar
                </Text>
              </View>
              <View style={styles.cardBottom}>
                <Text style={styles.rowSub}>{item.quantite} en stock</Text>
                <Ionicons name="chevron-forward" size={13} color={colors.textMuted} />
              </View>
            </TouchableOpacity>
          )}
        />
      )}

      <TouchableOpacity
        style={styles.fab}
        onPress={() =>
          router.push(onglet === "boutiques" ? "/admin-boutique-form" : "/admin-produit-form")
        }
      >
        <Ionicons name="add" size={26} color="#000" />
      </TouchableOpacity>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.bg },

  center: { flex: 1, backgroundColor: colors.bg, justifyContent: "center", alignItems: "center" },

  header: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    paddingHorizontal: spacing.xl,
    paddingTop: 60,
    paddingBottom: spacing.lg,
    backgroundColor: colors.bg,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
    zIndex: 10,
  },
  headerLeft: { flexDirection: "row", alignItems: "center", gap: spacing.md },
  adminBadge: {
    width: 38,
    height: 38,
    borderRadius: radius.sm,
    backgroundColor: colors.accentSoft,
    borderWidth: 1,
    borderColor: colors.accentSoftBorder,
    justifyContent: "center",
    alignItems: "center",
  },
  title: { fontSize: 20, fontWeight: "700", color: colors.textPrimary },
  subtitle: { fontSize: 12, color: colors.textSecondary, marginTop: 1 },
  headerActions: { flexDirection: "row", gap: spacing.sm },
  iconButton: {
    width: 36,
    height: 36,
    borderRadius: radius.sm,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    justifyContent: "center",
    alignItems: "center",
  },
  logoutButton: {
    width: 36,
    height: 36,
    borderRadius: radius.sm,
    backgroundColor: colors.dangerBg,
    borderWidth: 1,
    borderColor: colors.dangerBgSoft,
    justifyContent: "center",
    alignItems: "center",
  },
  notifBadge: {
    position: "absolute",
    top: -4,
    right: -4,
    backgroundColor: colors.danger,
    borderRadius: 8,
    minWidth: 16,
    height: 16,
    justifyContent: "center",
    alignItems: "center",
    paddingHorizontal: 3,
  },
  notifBadgeText: { color: "#fff", fontSize: 9, fontWeight: "700" },

  statsRow: { flexDirection: "row", gap: spacing.md, marginTop: spacing.lg, marginHorizontal: spacing.xl, marginBottom: spacing.lg },
  statCard: {
    flex: 1,
    backgroundColor: colors.surface,
    borderRadius: radius.md,
    padding: spacing.lg,
    borderWidth: 1,
    borderColor: colors.border,
  },
  statIconCircle: {
    width: 32,
    height: 32,
    borderRadius: radius.sm,
    backgroundColor: colors.accentSoft,
    justifyContent: "center",
    alignItems: "center",
    marginBottom: spacing.sm,
  },
  statValue: { fontSize: 24, fontWeight: "700", color: colors.textPrimary },
  statLabel: { fontSize: 11, color: colors.textSecondary, marginTop: 2 },

  chartCard: {
    backgroundColor: colors.surface, borderRadius: radius.lg, padding: spacing.lg,
    borderWidth: 1, borderColor: colors.border, marginHorizontal: spacing.xl, marginBottom: spacing.lg,
    ...shadow.soft,
  },
  chartHeader: { flexDirection: "row", alignItems: "center", gap: spacing.sm },
  sectionLabel: { fontSize: 13, color: colors.textPrimary, fontWeight: "700" },
  chartSubLabel: { fontSize: 11, color: colors.textMuted, marginTop: 3, marginBottom: spacing.lg },

  chartHeaderRow: { flexDirection: "row", justifyContent: "space-between", alignItems: "center" },
voirPlusButton: {
  flexDirection: "row", alignItems: "center", gap: 3,
  backgroundColor: colors.accentSoft, borderRadius: radius.full,
  paddingHorizontal: spacing.sm + 2, paddingVertical: 4,
  borderWidth: 1, borderColor: colors.accentSoftBorder,
},
voirPlusText: { fontSize: 12, color: colors.accent, fontWeight: "600" },
voirToutBar: {
  flexDirection: "row", justifyContent: "center", alignItems: "center", gap: 4,
  marginTop: spacing.sm, paddingVertical: spacing.sm,
  borderTopWidth: 1, borderTopColor: colors.border,
},
voirToutBarText: { fontSize: 12, color: colors.accent, fontWeight: "600" },

  barRow: { flexDirection: "row", alignItems: "center", gap: spacing.sm, marginBottom: spacing.md },
  barLabel: { width: 78, fontSize: 11, color: colors.textSecondary, fontWeight: "500" },
  barTrack: { flex: 1, height: 10, borderRadius: 5, backgroundColor: colors.surfaceAlt, overflow: "hidden" },
  barFill: { height: "100%", borderRadius: 5 },
  barValue: { width: 55, fontSize: 11, fontWeight: "700", textAlign: "right" },

  predictionRow: {
    flexDirection: "row", alignItems: "center", gap: spacing.sm,
    backgroundColor: colors.surface, borderRadius: radius.sm, padding: spacing.md,
    marginBottom: spacing.sm, marginHorizontal: spacing.xl, borderWidth: 1, borderColor: colors.border,
  },
  predictionDot: { width: 8, height: 8, borderRadius: 4 },
  predictionNom: { flex: 1, color: colors.textPrimary, fontSize: 13, fontWeight: "600" },
  predictionPill: { paddingHorizontal: spacing.sm, paddingVertical: 3, borderRadius: radius.full },
  predictionPillText: { fontSize: 11, fontWeight: "700" },

  tabs: { flexDirection: "row", gap: spacing.sm, backgroundColor: colors.surface, borderRadius: radius.sm, padding: 4, marginHorizontal: spacing.xl, marginBottom: spacing.md },
  tab: { flex: 1, paddingVertical: 10, borderRadius: radius.sm - 2, alignItems: "center" },
  tabActive: { backgroundColor: colors.surfaceAlt },
  tabText: { color: colors.textMuted, fontSize: 13, fontWeight: "600" },
  tabTextActive: { color: colors.textPrimary },

  searchBar: {
    flexDirection: "row", alignItems: "center", backgroundColor: colors.surface,
    borderWidth: 1, borderColor: colors.border, borderRadius: radius.sm,
    paddingHorizontal: spacing.md, paddingVertical: 10, gap: spacing.sm,
    marginHorizontal: spacing.xl, marginBottom: spacing.sm,
  },
  searchInput: { flex: 1, color: colors.textPrimary, fontSize: 14 },

  emptyBox: { alignItems: "center", marginTop: 60, gap: spacing.md },
  empty: { color: colors.textMuted, textAlign: "center", fontSize: 13 },

  sectionHeader: {
    flexDirection: "row", alignItems: "center", gap: spacing.sm,
    paddingVertical: spacing.sm, paddingTop: spacing.lg, paddingHorizontal: spacing.xl,
  },
  sectionHeaderText: { color: colors.textPrimary, fontSize: 13, fontWeight: "700", flex: 1 },
  sectionHeaderCount: {
    color: colors.textMuted, fontSize: 11, backgroundColor: colors.surface,
    paddingHorizontal: spacing.sm, paddingVertical: 2, borderRadius: radius.full,
  },

  row: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: colors.surface,
    borderRadius: radius.sm + 2,
    padding: spacing.md + 2,
    marginBottom: spacing.sm,
    marginHorizontal: spacing.xl,
    borderWidth: 1,
    borderColor: colors.border,
    gap: spacing.md,
  },
  dot: { width: 8, height: 8, borderRadius: 4 },
  rowText: { color: colors.textPrimary, fontSize: 14, fontWeight: "600", flex: 1 },
  rowSub: { color: colors.textSecondary, fontSize: 12 },
  rowPrix: { color: colors.accent, fontSize: 14, fontWeight: "700" },
  statusPill: { paddingHorizontal: spacing.sm, paddingVertical: 3, borderRadius: radius.full },
  statusPillText: { fontSize: 11, fontWeight: "600" },

  card: {
    backgroundColor: colors.surface,
    borderRadius: radius.sm + 2,
    padding: spacing.md + 2,
    marginBottom: spacing.sm,
    marginHorizontal: spacing.xl,
    borderWidth: 1,
    borderColor: colors.border,
  },
  cardTop: { flexDirection: "row", justifyContent: "space-between", alignItems: "center" },
  cardBottom: { flexDirection: "row", justifyContent: "space-between", alignItems: "center", marginTop: spacing.sm },

  fab: {
    position: "absolute",
    bottom: 30,
    right: 20,
    width: 56,
    height: 56,
    borderRadius: 28,
    backgroundColor: colors.accent,
    justifyContent: "center",
    alignItems: "center",
    ...shadow.accent,
  },

  predictionHeaderRow: {
  flexDirection: "row", justifyContent: "space-between", alignItems: "center",
  marginHorizontal: spacing.xl, marginBottom: spacing.md,
},

});