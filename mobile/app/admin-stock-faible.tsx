import { useEffect, useState, useMemo } from "react";
import {
  View,
  Text,
  SectionList,
  StyleSheet,
  ActivityIndicator,
  TouchableOpacity,
} from "react-native";
import { useRouter } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import { getProduitsStockFaible } from "../lib/api";
import { colors, radius, spacing } from "../lib/theme";

interface ProduitAlerte {
  id: string;
  nom: string;
  prix_vente: number;
  quantite: number;
  seuil_alerte: number;
  boutiques: { nom: string } | null;
}

export default function AdminStockFaibleScreen() {
  const router = useRouter();
  const [produits, setProduits] = useState<ProduitAlerte[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  useEffect(() => {
    charger();
  }, []);

  async function charger() {
    setLoading(true);
    try {
      const data = await getProduitsStockFaible();
      setProduits(data as ProduitAlerte[]);
    } finally {
      setLoading(false);
    }
  }

  async function rafraichir() {
    setRefreshing(true);
    await charger();
    setRefreshing(false);
  }

  const sections = useMemo(() => {
    const groupes = new Map<string, { nom: string; data: ProduitAlerte[] }>();
    produits.forEach((p) => {
      const nomBoutique = p.boutiques?.nom ?? "Boutique inconnue";
      if (!groupes.has(nomBoutique)) {
        groupes.set(nomBoutique, { nom: nomBoutique, data: [] });
      }
      groupes.get(nomBoutique)!.data.push(p);
    });
    return Array.from(groupes.values())
      .sort((a, b) => a.nom.localeCompare(b.nom))
      .map((g) => ({ title: g.nom, data: g.data }));
  }, [produits]);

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
          <Text style={styles.title}>Stock faible</Text>
          <Text style={styles.subtitle}>{produits.length} produit{produits.length > 1 ? "s" : ""} à réapprovisionner</Text>
        </View>
        <TouchableOpacity style={styles.iconButton} onPress={rafraichir} disabled={refreshing}>
          {refreshing ? (
            <ActivityIndicator size="small" color={colors.accent} />
          ) : (
            <Ionicons name="refresh" size={20} color={colors.accent} />
          )}
        </TouchableOpacity>
      </View>

      <SectionList
        sections={sections}
        keyExtractor={(item) => item.id}
        contentContainerStyle={{ paddingBottom: spacing.xxl }}
        stickySectionHeadersEnabled={false}
        ListEmptyComponent={
          <View style={styles.emptyBox}>
            <Ionicons name="checkmark-circle-outline" size={32} color={colors.accent} />
            <Text style={styles.empty}>Tous les stocks sont à un niveau correct.</Text>
          </View>
        }
        renderSectionHeader={({ section }) => (
          <View style={styles.sectionHeader}>
            <Ionicons name="storefront-outline" size={13} color={colors.danger} />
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
                  prixAchat: "0",
                  prixVente: String(item.prix_vente),
                  quantite: String(item.quantite),
                  seuilAlerte: String(item.seuil_alerte),
                  boutiqueNom: item.boutiques?.nom ?? "",
                },
              })
            }
          >
            <View style={styles.cardIconBox}>
              <Ionicons name="alert-circle" size={18} color={colors.danger} />
            </View>
            <View style={{ flex: 1 }}>
              <Text style={styles.cardNom}>{item.nom}</Text>
              <Text style={styles.cardDetail}>
                {item.quantite} restant{item.quantite > 1 ? "s" : ""} · seuil {item.seuil_alerte}
              </Text>
            </View>
            <Ionicons name="chevron-forward" size={14} color={colors.textMuted} />
          </TouchableOpacity>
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
    width: 36, height: 36, borderRadius: radius.sm, backgroundColor: colors.surface,
    borderWidth: 1, borderColor: colors.border, justifyContent: "center", alignItems: "center",
  },
  iconButton: {
    width: 36, height: 36, borderRadius: radius.sm, backgroundColor: colors.surface,
    borderWidth: 1, borderColor: colors.border, justifyContent: "center", alignItems: "center",
  },
  title: { fontSize: 17, fontWeight: "700", color: colors.textPrimary },
  subtitle: { fontSize: 12, color: colors.textSecondary, marginTop: 1 },

  emptyBox: { alignItems: "center", marginTop: 60, gap: spacing.md },
  empty: { color: colors.textMuted, textAlign: "center", fontSize: 13, paddingHorizontal: 40 },

  sectionHeader: {
    flexDirection: "row", alignItems: "center", gap: spacing.sm,
    paddingVertical: spacing.sm, paddingTop: spacing.lg,
  },
  sectionHeaderText: { color: colors.textPrimary, fontSize: 13, fontWeight: "700", flex: 1 },
  sectionHeaderCount: {
    color: colors.danger, fontSize: 11, backgroundColor: colors.dangerBgSoft,
    paddingHorizontal: spacing.sm, paddingVertical: 2, borderRadius: radius.full,
  },

  card: {
    flexDirection: "row", alignItems: "center", gap: spacing.md,
    backgroundColor: colors.surface, borderRadius: radius.sm + 2, padding: spacing.md + 2,
    marginBottom: spacing.sm, borderWidth: 1, borderColor: colors.border,
  },
  cardIconBox: {
    width: 36, height: 36, borderRadius: radius.sm, backgroundColor: colors.dangerBgSoft,
    justifyContent: "center", alignItems: "center",
  },
  cardNom: { color: colors.textPrimary, fontSize: 14, fontWeight: "600" },
  cardDetail: { color: colors.textSecondary, fontSize: 12, marginTop: 2 },
});