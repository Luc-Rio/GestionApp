import { useEffect, useState, useMemo } from "react";
import {
  View,
  Text,
  FlatList,
  StyleSheet,
  ActivityIndicator,
  TouchableOpacity,
  TextInput,
  Image,
} from "react-native";
import { useRouter } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import { getProduitsUniques, ProduitUnique } from "../lib/api";
import { colors, radius, spacing } from "../lib/theme";

export default function AdminProduitsUniquesScreen() {
  const router = useRouter();
  const [produits, setProduits] = useState<ProduitUnique[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [recherche, setRecherche] = useState("");

  useEffect(() => {
    charger();
  }, []);

  async function charger() {
    setLoading(true);
    try {
      const data = await getProduitsUniques();
      setProduits(data);
    } finally {
      setLoading(false);
    }
  }

  async function rafraichir() {
    setRefreshing(true);
    await charger();
    setRefreshing(false);
  }

  const produitsFiltres = useMemo(() => {
    if (!recherche.trim()) return produits;
    return produits.filter((p) => p.nom.toLowerCase().includes(recherche.toLowerCase().trim()));
  }, [produits, recherche]);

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
          onPress={() => (router.canGoBack() ? router.back() : router.replace("/admin-dashboard"))}
          style={styles.backButton}
        >
          <Ionicons name="chevron-back" size={22} color={colors.textPrimary} />
        </TouchableOpacity>
        <View style={{ flex: 1 }}>
          <Text style={styles.title}>Catalogue produits</Text>
          <Text style={styles.subtitle}>{produits.length} produit{produits.length > 1 ? "s" : ""} différent{produits.length > 1 ? "s" : ""}</Text>
        </View>
        <TouchableOpacity style={styles.iconButton} onPress={rafraichir} disabled={refreshing}>
          {refreshing ? (
            <ActivityIndicator size="small" color={colors.accent} />
          ) : (
            <Ionicons name="refresh" size={20} color={colors.accent} />
          )}
        </TouchableOpacity>
      </View>

      <View style={styles.searchBar}>
        <Ionicons name="search" size={18} color={colors.textMuted} />
        <TextInput
          style={styles.searchInput}
          placeholder="Rechercher un produit"
          placeholderTextColor={colors.textMuted}
          value={recherche}
          onChangeText={setRecherche}
        />
        {recherche.length > 0 && (
          <TouchableOpacity onPress={() => setRecherche("")}>
            <Ionicons name="close-circle" size={18} color={colors.textMuted} />
          </TouchableOpacity>
        )}
      </View>

      <FlatList
        data={produitsFiltres}
        keyExtractor={(item) => item.nom}
        contentContainerStyle={{ paddingBottom: spacing.xxl }}
        ListEmptyComponent={
          <View style={styles.emptyBox}>
            <Ionicons name="cube-outline" size={32} color={colors.border} />
            <Text style={styles.empty}>
              {recherche ? "Aucun produit ne correspond." : "Aucun produit pour le moment."}
            </Text>
          </View>
        }
        renderItem={({ item }) => (
        <View style={styles.card}>
            <View style={styles.cardImage}>
            {item.photoUrl ? (
                <Image source={{ uri: item.photoUrl }} style={styles.cardImagePhoto} />
            ) : (
                <Ionicons name="cube" size={26} color={colors.accent} />
            )}
            </View>
            <View style={styles.cardBody}>
            <Text style={styles.produitNom} numberOfLines={1}>{item.nom}</Text>
            <View style={styles.tagsRow}>
                <View style={styles.tag}>
                <Ionicons name="storefront-outline" size={11} color={colors.textMuted} />
                <Text style={styles.tagText}>
                    {item.nombreBoutiques} boutique{item.nombreBoutiques > 1 ? "s" : ""}
                </Text>
                </View>
                <View style={styles.tag}>
                <Ionicons name="cube-outline" size={11} color={colors.textMuted} />
                <Text style={styles.tagText}>{item.quantiteTotale} en stock</Text>
                </View>
            </View>
            <Text style={styles.prix}>
                {item.prixVenteMin === item.prixVenteMax
                ? `${item.prixVenteMin.toLocaleString("fr-FR")} Ar`
                : `${item.prixVenteMin.toLocaleString("fr-FR")} - ${item.prixVenteMax.toLocaleString("fr-FR")} Ar`}
            </Text>
            </View>
            <TouchableOpacity
            style={styles.editButton}
            onPress={() => router.push({ pathname: "/admin-produit-unique-edit", params: { nom: item.nom } })}
            >
            <Ionicons name="pencil" size={14} color="#000" />
            <Text style={styles.editButtonText}>Modifier</Text>
            </TouchableOpacity>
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
    width: 36, height: 36, borderRadius: radius.sm, backgroundColor: colors.surface,
    borderWidth: 1, borderColor: colors.border, justifyContent: "center", alignItems: "center",
  },
  iconButton: {
    width: 36, height: 36, borderRadius: radius.sm, backgroundColor: colors.surface,
    borderWidth: 1, borderColor: colors.border, justifyContent: "center", alignItems: "center",
  },
  title: { fontSize: 17, fontWeight: "700", color: colors.textPrimary },
  subtitle: { fontSize: 12, color: colors.textSecondary, marginTop: 1 },

  searchBar: {
    flexDirection: "row", alignItems: "center", backgroundColor: colors.surface,
    borderWidth: 1, borderColor: colors.border, borderRadius: radius.sm,
    paddingHorizontal: spacing.md, paddingVertical: 11, gap: spacing.sm, marginBottom: spacing.lg,
  },
  searchInput: { flex: 1, color: colors.textPrimary, fontSize: 14 },

  emptyBox: { alignItems: "center", marginTop: 60, gap: spacing.md },
  empty: { color: colors.textMuted, textAlign: "center", fontSize: 13 },

  card: {
    flexDirection: "row", gap: spacing.md,
    backgroundColor: colors.surface, borderRadius: radius.md + 2, padding: spacing.md,
    marginBottom: spacing.md, borderWidth: 1, borderColor: colors.border,
  },
  cardImage: {
    width: 64, height: 64, borderRadius: radius.sm, backgroundColor: colors.accentSoft,
    borderWidth: 1, borderColor: colors.accentSoftBorder, justifyContent: "center", alignItems: "center",
    overflow: "hidden",
  },
  cardImagePhoto: { width: "100%", height: "100%" },
  cardBody: { flex: 1, justifyContent: "center" },
  produitNom: { fontSize: 15, fontWeight: "600", color: colors.textPrimary, marginBottom: 4 },
  tagsRow: { flexDirection: "row", gap: spacing.sm, marginBottom: 4 },
  tag: { flexDirection: "row", alignItems: "center", gap: 3 },
  tagText: { fontSize: 11, color: colors.textMuted },
  prix: { fontSize: 14, fontWeight: "700", color: colors.accent },
  editButton: {
  flexDirection: "row", alignItems: "center", gap: 5,
  backgroundColor: colors.accent, borderRadius: radius.full,
  paddingHorizontal: spacing.md, paddingVertical: 7,
  alignSelf: "center",
},
editButtonText: { color: "#000", fontSize: 12, fontWeight: "700" },
});