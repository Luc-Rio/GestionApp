import { useEffect, useState, useMemo, useCallback } from "react";
import {
  View,
  Text,
  FlatList,
  TouchableOpacity,
  StyleSheet,
  ActivityIndicator,
  Alert,
  Modal,
  TextInput,
  Pressable,
  Image,
} from "react-native";
import { useRouter, useFocusEffect } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import { useAuth } from "../lib/AuthContext";
import { getProduitsByBoutique } from "../lib/api";
import { supabase } from "../lib/supabase";
import { colors, radius, spacing, shadow } from "../lib/theme";
import {
  estEnLigne,
  ecouterConnexion,
  sauvegarderProduitsEnCache,
  getProduitsDepuisCache,
  ajouterVenteEnAttente,
  synchroniserVentesEnAttente,
  getNombreVentesEnAttente,
  ProduitCache,
} from "../lib/offline";

export default function ProduitsScreen() {
  const { boutique, loading: authLoading, setBoutique } = useAuth();
  const router = useRouter();
  const [produits, setProduits] = useState<ProduitCache[]>([]);
  const [loading, setLoading] = useState(true);
  const [recherche, setRecherche] = useState("");
  const [compteADeconnexion, setCompteADeconnexion] = useState<number | null>(null);

  const [produitSelectionne, setProduitSelectionne] = useState<ProduitCache | null>(null);
  const [quantiteSaisie, setQuantiteSaisie] = useState("1");
  const [vente, setVente] = useState(false);

  const [enLigne, setEnLigne] = useState(true);
  const [venteEnAttente, setVenteEnAttente] = useState(0);
  const [synchronisation, setSynchronisation] = useState(false);
  const [photoAgrandie, setPhotoAgrandie] = useState<string | null>(null);

  useEffect(() => {
    if (!authLoading && !boutique) {
      router.replace("/");
      return;
    }
    if (boutique) {
      initialiser();
    }
  }, [boutique, authLoading]);

  useEffect(() => {
    if (!boutique) return;

    const canal = supabase
      .channel("produits-realtime")
      .on(
        "postgres_changes",
        {
          event: "*",
          schema: "public",
          table: "produits",
          filter: `boutique_id=eq.${boutique.id}`,
        },
        async () => {
          const data = await getProduitsByBoutique(boutique.id);
          setProduits(data);
          await sauvegarderProduitsEnCache(boutique.id, data);
        }
      )
      .subscribe();

    return () => {
      supabase.removeChannel(canal);
    };
  }, [boutique]);

  useEffect(() => {
    const desabonner = ecouterConnexion(async (connecte) => {
      setEnLigne(connecte);
      if (connecte && boutique) {
        await lancerSynchronisation();
      }
    });
    return desabonner;
  }, [boutique]);

  useFocusEffect(
    useCallback(() => {
      getNombreVentesEnAttente().then(setVenteEnAttente);
    }, [])
  );

  useEffect(() => {
    if (!boutique) return;

    const verification = setInterval(async () => {
      const { data } = await supabase
        .from("boutiques")
        .select("actif")
        .eq("id", boutique.id)
        .single();

      if (data && !data.actif) {
        clearInterval(verification);
        setCompteADeconnexion(5);
      }
    }, 30000);

    return () => clearInterval(verification);
  }, [boutique]);

  useEffect(() => {
    if (compteADeconnexion === null) return;

    if (compteADeconnexion === 0) {
      (async () => {
        await supabase.auth.signOut();
        setBoutique(null);
        router.replace("/");
      })();
      return;
    }

    const timer = setTimeout(() => {
      setCompteADeconnexion(compteADeconnexion - 1);
    }, 1000);

    return () => clearTimeout(timer);
  }, [compteADeconnexion]);

  async function initialiser() {
    if (!boutique) return;
    setLoading(true);

    const connecte = await estEnLigne();
    setEnLigne(connecte);

    if (connecte) {
      try {
        const data = await getProduitsByBoutique(boutique.id);
        setProduits(data);
        await sauvegarderProduitsEnCache(boutique.id, data);
      } catch {
        const cache = await getProduitsDepuisCache(boutique.id);
        setProduits(cache);
      }
      await lancerSynchronisation();
    } else {
      const cache = await getProduitsDepuisCache(boutique.id);
      setProduits(cache);
    }

    const nb = await getNombreVentesEnAttente();
    setVenteEnAttente(nb);
    setLoading(false);
  }

  async function lancerSynchronisation() {
    const nb = await getNombreVentesEnAttente();
    if (nb === 0) return;

    setSynchronisation(true);
    const { reussies, echouees } = await synchroniserVentesEnAttente();
    setSynchronisation(false);

    const nouveauNb = await getNombreVentesEnAttente();
    setVenteEnAttente(nouveauNb);

    if (reussies > 0 && boutique) {
      const data = await getProduitsByBoutique(boutique.id);
      setProduits(data);
      await sauvegarderProduitsEnCache(boutique.id, data);
    }

    if (reussies > 0) {
      Alert.alert(
        "Synchronisation terminée",
        `${reussies} vente${reussies > 1 ? "s" : ""} synchronisée${reussies > 1 ? "s" : ""}.` +
          (echouees > 0 ? ` ${echouees} en erreur, réessai automatique plus tard.` : "")
      );
    }
  }

  async function chargerProduits() {
    if (!boutique) return;
    setLoading(true);
    if (await estEnLigne()) {
      const data = await getProduitsByBoutique(boutique.id);
      setProduits(data);
      await sauvegarderProduitsEnCache(boutique.id, data);
    } else {
      const cache = await getProduitsDepuisCache(boutique.id);
      setProduits(cache);
    }
    setLoading(false);
  }

  const produitsFiltres = useMemo(() => {
    if (!recherche.trim()) return produits;
    return produits.filter((p) =>
      p.nom.toLowerCase().includes(recherche.toLowerCase().trim())
    );
  }, [produits, recherche]);

  function ouvrirModaleVente(produit: ProduitCache) {
    setProduitSelectionne(produit);
    setQuantiteSaisie("1");
  }

  function fermerModale() {
    setProduitSelectionne(null);
  }

  async function confirmerVente() {
    if (!produitSelectionne || !boutique) return;

    const qte = parseInt(quantiteSaisie, 10);
    if (!qte || qte <= 0) {
      Alert.alert("Quantité invalide", "Merci d'entrer un nombre valide.");
      return;
    }

    if (qte > produitSelectionne.quantite) {
      Alert.alert("Stock insuffisant", `Il ne reste que ${produitSelectionne.quantite} unités.`);
      return;
    }

    setVente(true);
    try {
      const connecte = await estEnLigne();

      // Met à jour l'affichage local immédiatement, en ligne ou hors-ligne
      setProduits((prev) =>
        prev.map((p) =>
          p.id === produitSelectionne.id ? { ...p, quantite: p.quantite - qte } : p
        )
      );
      await sauvegarderProduitsEnCache(
        boutique.id,
        produits.map((p) =>
          p.id === produitSelectionne.id ? { ...p, quantite: p.quantite - qte } : p
        )
      );

      if (connecte) {
        const { error: updateError } = await supabase
          .from("produits")
          .update({ quantite: produitSelectionne.quantite - qte })
          .eq("id", produitSelectionne.id);
        if (updateError) throw updateError;

        const { error: venteError } = await supabase.from("ventes").insert({
          produit_id: produitSelectionne.id,
          produit_nom: produitSelectionne.nom,
          boutique_id: boutique.id,
          quantite_vendue: qte,
          prix_applique: produitSelectionne.prix_vente,
          prix_achat_applique: produitSelectionne.prix_achat,
        });
        if (venteError) throw venteError;

        fermerModale();
        Alert.alert("Vente enregistrée", `${qte} × ${produitSelectionne.nom} vendu.`);
      } else {
        await ajouterVenteEnAttente({
          idLocal: `${Date.now()}-${Math.random()}`,
          produitId: produitSelectionne.id,
          produitNom: produitSelectionne.nom,
          boutiqueId: boutique.id,
          quantiteVendue: qte,
          prixVente: produitSelectionne.prix_vente,
          prixAchat: produitSelectionne.prix_achat,
          dateCreation: new Date().toISOString(),
        });
        const nb = await getNombreVentesEnAttente();
        setVenteEnAttente(nb);

        fermerModale();
        Alert.alert(
          "Vente enregistrée (hors-ligne)",
          `${qte} × ${produitSelectionne.nom} vendu. Sera synchronisé dès le retour de connexion.`
        );
      }
    } catch (e) {
      Alert.alert("Erreur", String(e));
    } finally {
      setVente(false);
    }
  }

  function handleDeconnexion() {
    if (venteEnAttente > 0) {
      Alert.alert(
        "Ventes en attente",
        `${venteEnAttente} vente(s) n'ont pas encore été synchronisées. Se déconnecter quand même ?`,
        [
          { text: "Annuler", style: "cancel" },
          { text: "Se déconnecter", style: "destructive", onPress: deconnecterMaintenant },
        ]
      );
      return;
    }
    Alert.alert("Déconnexion", "Voulez-vous vraiment vous déconnecter ?", [
      { text: "Annuler", style: "cancel" },
      { text: "Déconnexion", style: "destructive", onPress: deconnecterMaintenant },
    ]);
  }

  async function deconnecterMaintenant() {
    await supabase.auth.signOut();
    setBoutique(null);
    router.replace("/");
  }

  if (authLoading || loading) {
    return (
      <View style={styles.center}>
        <ActivityIndicator color={colors.accent} />
      </View>
    );
  }

  return (
    <View style={styles.container}>
      {/* Bandeau de statut connexion */}
      {(!enLigne || venteEnAttente > 0 || synchronisation) && (
        <View
          style={[
            styles.statusBar,
            !enLigne ? styles.statusBarOffline : styles.statusBarSyncing,
          ]}
        >
          <Ionicons
            name={!enLigne ? "cloud-offline-outline" : "sync-outline"}
            size={14}
            color={!enLigne ? colors.danger : colors.accent}
          />
          <Text style={[styles.statusBarText, { color: !enLigne ? colors.danger : colors.accent }]}>
            {synchronisation
              ? "Synchronisation en cours..."
              : !enLigne
              ? `Hors-ligne${venteEnAttente > 0 ? ` · ${venteEnAttente} vente(s) en attente` : ""}`
              : `${venteEnAttente} vente(s) en attente de synchronisation`}
          </Text>
        </View>
      )}

      {/* Header */}
      <View style={styles.header}>
        <View style={styles.headerLeft}>
          <View style={styles.logoIcon}>
            <Ionicons name="leaf" size={16} color="#000" />
          </View>
          <View>
            <Text style={styles.title}>Dashboard Vendeur</Text>
            <Text style={styles.subtitle}>{boutique?.nom}</Text>
          </View>
        </View>
        <TouchableOpacity style={styles.logoutButton} onPress={handleDeconnexion}>
          <Ionicons name="log-out-outline" size={20} color={colors.danger} />
        </TouchableOpacity>
      </View>

      {/* Actions rapides */}
      <View style={styles.quickActions}>
        <TouchableOpacity
          style={[styles.quickAction, !enLigne && styles.quickActionDisabled]}
          onPress={() => (enLigne ? router.push("/messagerie") : Alert.alert("Hors-ligne", "La messagerie nécessite une connexion."))}
        >
          <Ionicons name="chatbubble-outline" size={20} color={enLigne ? colors.accent : colors.textMuted} />
          <Text style={[styles.quickActionText, !enLigne && { color: colors.textMuted }]}>Message</Text>
        </TouchableOpacity>
        <TouchableOpacity
          style={[styles.quickAction, !enLigne && styles.quickActionDisabled]}
          onPress={() => (enLigne ? router.push("/historique") : Alert.alert("Hors-ligne", "L'historique nécessite une connexion."))}
        >
          <Ionicons name="time-outline" size={20} color={enLigne ? colors.accent : colors.textMuted} />
          <Text style={[styles.quickActionText, !enLigne && { color: colors.textMuted }]}>Historique</Text>
        </TouchableOpacity>
        <TouchableOpacity
          style={[styles.quickAction, !enLigne && styles.quickActionDisabled]}
          onPress={() => (enLigne ? router.push("/cloture") : Alert.alert("Hors-ligne", "La clôture nécessite une connexion."))}
        >
          <Ionicons name="bar-chart-outline" size={20} color={enLigne ? colors.accent : colors.textMuted} />
          <Text style={[styles.quickActionText, !enLigne && { color: colors.textMuted }]}>Bilan</Text>
        </TouchableOpacity>
      </View>

      {/* Recherche */}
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

      <Text style={styles.sectionTitle}>Produits à vendre</Text>

      <FlatList
        data={produitsFiltres}
        keyExtractor={(item) => item.id}
        contentContainerStyle={{ paddingBottom: spacing.xxl }}
        refreshing={loading}
        onRefresh={chargerProduits}
        ListEmptyComponent={
          <View style={styles.emptyBox}>
            <Ionicons name="cube-outline" size={32} color={colors.border} />
            <Text style={styles.empty}>
              {recherche
                ? "Aucun produit ne correspond à votre recherche."
                : "Aucun produit pour cette boutique."}
            </Text>
          </View>
        }
        renderItem={({ item }) => {
          const stockFaible = item.quantite <= item.seuil_alerte;
          return (
            <View style={styles.card}>
              {item.photo_url ? (
                <TouchableOpacity onPress={() => setPhotoAgrandie(item.photo_url)}>
                  <View style={styles.cardImage}>
                    <Image source={{ uri: item.photo_url }} style={styles.cardImagePhoto} />
                  </View>
                </TouchableOpacity>
              ) : (
                <View style={styles.cardImage}>
                  <Ionicons name="cube" size={32} color={colors.accent} />
                </View>
              )}
              <View style={styles.cardBody}>
                <Text style={styles.produitNom} numberOfLines={1}>{item.nom}</Text>
                <View style={styles.qteRow}>
                  <Text style={styles.produitQte}>{item.quantite} en stock</Text>
                  {stockFaible && (
                    <View style={styles.badge}>
                      <Ionicons name="alert-circle" size={11} color={colors.danger} />
                      <Text style={styles.badgeText}>Stock faible</Text>
                    </View>
                  )}
                </View>
                <View style={styles.row}>
                  <Text style={styles.produitPrix}>
                    {item.prix_vente.toLocaleString("fr-FR")} Ar
                  </Text>
                  <TouchableOpacity
                    style={styles.button}
                    onPress={() => ouvrirModaleVente(item)}
                  >
                    <Text style={styles.buttonText}>Vendre</Text>
                  </TouchableOpacity>
                </View>
              </View>
            </View>
          );
        }}
      />

      <Modal visible={compteADeconnexion !== null} transparent animationType="fade">
        <View style={styles.blockOverlay}>
          <View style={styles.blockCard}>
            <View style={styles.blockIconCircle}>
              <Ionicons name="lock-closed" size={28} color={colors.danger} />
            </View>
            <Text style={styles.blockTitle}>Compte bloqué</Text>
            <Text style={styles.blockSubtitle}>
              Votre accès a été désactivé par l'administrateur.
            </Text>
            <Text style={styles.blockCountdown}>{compteADeconnexion}</Text>
            <Text style={styles.blockHint}>Déconnexion automatique</Text>
          </View>
        </View>
      </Modal>

      <Modal
        visible={produitSelectionne !== null}
        transparent
        animationType="fade"
        onRequestClose={fermerModale}
      >
        <Pressable style={styles.overlay} onPress={fermerModale}>
          <Pressable style={styles.modalCard} onPress={() => {}}>
            <View style={styles.modalIconCircle}>
              <Ionicons name="cart" size={22} color={colors.accent} />
            </View>
            <Text style={styles.modalTitle}>Vendre</Text>
            <Text style={styles.modalSubtitle}>
              {produitSelectionne?.nom} — {produitSelectionne?.quantite} en stock
            </Text>
            {!enLigne && (
              <View style={styles.offlineNotice}>
                <Ionicons name="cloud-offline-outline" size={14} color={colors.danger} />
                <Text style={styles.offlineNoticeText}>
                  Vente hors-ligne — synchronisée automatiquement plus tard
                </Text>
              </View>
            )}

            <Text style={styles.label}>Quantité à vendre</Text>
            <TextInput
              style={styles.input}
              value={quantiteSaisie}
              onChangeText={setQuantiteSaisie}
              keyboardType="numeric"
              autoFocus
            />

            <View style={styles.modalActions}>
              <TouchableOpacity style={styles.cancelButton} onPress={fermerModale}>
                <Text style={styles.cancelButtonText}>Annuler</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={styles.confirmButton}
                onPress={confirmerVente}
                disabled={vente}
              >
                {vente ? (
                  <ActivityIndicator color="#000" />
                ) : (
                  <Text style={styles.buttonText}>Confirmer</Text>
                )}
              </TouchableOpacity>
            </View>
          </Pressable>
        </Pressable>
      </Modal>

      <Modal
        visible={photoAgrandie !== null}
        transparent
        animationType="fade"
        onRequestClose={() => setPhotoAgrandie(null)}
      >
        <Pressable
          style={styles.photoOverlay}
          onPress={() => setPhotoAgrandie(null)}
        >
          <TouchableOpacity
            style={styles.photoCloseButton}
            onPress={() => setPhotoAgrandie(null)}
          >
            <Ionicons name="close" size={26} color="#fff" />
          </TouchableOpacity>
          {photoAgrandie && (
            <Image
              source={{ uri: photoAgrandie }}
              style={styles.photoAgrandiePreview}
              resizeMode="contain"
            />
          )}
        </Pressable>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.bg, paddingHorizontal: spacing.xl, paddingTop: 60 },
  center: { flex: 1, backgroundColor: colors.bg, justifyContent: "center", alignItems: "center" },

  statusBar: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.sm,
    borderRadius: radius.sm,
    paddingVertical: spacing.sm,
    paddingHorizontal: spacing.md,
    marginBottom: spacing.md,
  },
  statusBarOffline: { backgroundColor: colors.dangerBgSoft, borderWidth: 1, borderColor: colors.dangerBg },
  statusBarSyncing: { backgroundColor: colors.accentSoft, borderWidth: 1, borderColor: colors.accentSoftBorder },
  statusBarText: { fontSize: 12, fontWeight: "600" },

  header: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: spacing.lg,
  },
  headerLeft: { flexDirection: "row", alignItems: "center", gap: spacing.sm + 2 },
  logoIcon: {
    width: 30,
    height: 30,
    borderRadius: radius.sm,
    backgroundColor: colors.accent,
    justifyContent: "center",
    alignItems: "center",
  },
  title: { fontSize: 17, fontWeight: "700", color: colors.textPrimary },
  subtitle: { fontSize: 12, color: colors.textSecondary, marginTop: 1 },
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

  quickActions: {
    flexDirection: "row",
    gap: spacing.sm,
    marginBottom: spacing.lg,
  },
  quickAction: {
    flex: 1,
    backgroundColor: colors.surface,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.border,
    paddingVertical: spacing.md,
    alignItems: "center",
    gap: 4,
  },
  quickActionDisabled: { opacity: 0.5 },
  quickActionText: { fontSize: 11, color: colors.textSecondary, fontWeight: "600" },

  searchBar: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.sm,
    paddingHorizontal: spacing.md,
    paddingVertical: 11,
    gap: spacing.sm,
    marginBottom: spacing.lg,
  },
  searchInput: { flex: 1, color: colors.textPrimary, fontSize: 14, padding: 0 },

  sectionTitle: {
    fontSize: 14,
    fontWeight: "700",
    color: colors.textPrimary,
    marginBottom: spacing.md,
  },

  emptyBox: { alignItems: "center", marginTop: 60, gap: spacing.md },
  empty: { color: colors.textMuted, textAlign: "center", fontSize: 13, paddingHorizontal: 40 },

  card: {
    flexDirection: "row",
    backgroundColor: colors.surface,
    borderRadius: radius.md + 2,
    padding: spacing.md,
    marginBottom: spacing.md,
    borderWidth: 1,
    borderColor: colors.border,
    gap: spacing.md,
  },
  
  cardBody: { flex: 1 },
  produitNom: { fontSize: 15, fontWeight: "600", color: colors.textPrimary },
  qteRow: { flexDirection: "row", alignItems: "center", gap: spacing.sm, marginTop: 3, marginBottom: spacing.sm },
  produitQte: { fontSize: 12, color: colors.textSecondary },
  badge: {
    flexDirection: "row",
    alignItems: "center",
    gap: 3,
    backgroundColor: colors.dangerBgSoft,
    paddingHorizontal: spacing.sm - 2,
    paddingVertical: 2,
    borderRadius: radius.sm - 2,
  },
  badgeText: { color: colors.danger, fontSize: 9, fontWeight: "600" },
  row: { flexDirection: "row", justifyContent: "space-between", alignItems: "center" },
  produitPrix: { fontSize: 15, fontWeight: "700", color: colors.textPrimary },
  button: {
    backgroundColor: colors.accent,
    borderRadius: radius.full,
    paddingVertical: 7,
    paddingHorizontal: spacing.lg,
  },
  buttonText: { color: "#000", fontWeight: "700", fontSize: 12 },

  overlay: {
    flex: 1,
    backgroundColor: "rgba(0,0,0,0.7)",
    justifyContent: "center",
    padding: spacing.xxl,
  },
  modalCard: {
    backgroundColor: colors.surface,
    borderRadius: radius.lg,
    padding: spacing.xxl,
    borderWidth: 1,
    borderColor: colors.border,
    ...shadow.soft,
  },
  modalIconCircle: {
    width: 48,
    height: 48,
    borderRadius: radius.lg,
    backgroundColor: colors.accentSoft,
    borderWidth: 1,
    borderColor: colors.accentSoftBorder,
    justifyContent: "center",
    alignItems: "center",
    alignSelf: "center",
    marginBottom: spacing.md,
  },
  modalTitle: { fontSize: 18, fontWeight: "700", color: colors.textPrimary, textAlign: "center" },
  modalSubtitle: {
    fontSize: 13,
    color: colors.textSecondary,
    textAlign: "center",
    marginTop: 4,
    marginBottom: spacing.md,
  },
  offlineNotice: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    backgroundColor: colors.dangerBgSoft,
    borderRadius: radius.sm,
    padding: spacing.sm,
    marginBottom: spacing.lg,
  },
  offlineNoticeText: { fontSize: 11, color: colors.danger, flex: 1 },
  label: { fontSize: 13, color: colors.textSecondary, marginBottom: spacing.sm },
  input: {
    backgroundColor: colors.surfaceAlt,
    borderWidth: 1,
    borderColor: colors.borderStrong,
    borderRadius: radius.sm,
    padding: spacing.md,
    color: colors.textPrimary,
    fontSize: 16,
    marginBottom: spacing.xl,
    textAlign: "center",
  },
  modalActions: { flexDirection: "row", gap: spacing.md },
  cancelButton: {
    flex: 1,
    backgroundColor: colors.surfaceAlt,
    borderWidth: 1,
    borderColor: colors.borderStrong,
    borderRadius: radius.sm,
    padding: spacing.md,
    alignItems: "center",
  },
  cancelButtonText: { color: colors.textPrimary, fontWeight: "600" },
  confirmButton: {
    flex: 1,
    backgroundColor: colors.accent,
    borderRadius: radius.sm,
    padding: spacing.md,
    alignItems: "center",
  },

cardImage: {
  width: 80,
  height: 80,
  borderRadius: radius.md,
  backgroundColor: colors.accentSoft,
  borderWidth: 1,
  borderColor: colors.accentSoftBorder,
  justifyContent: "center",
  alignItems: "center",
},
cardImagePhoto: {
  width: "100%",
  height: "100%",
  borderRadius: radius.sm,
},

photoOverlay: {
  flex: 1,
  backgroundColor: "rgba(0,0,0,0.95)",
  justifyContent: "center",
  alignItems: "center",
},
photoCloseButton: {
  position: "absolute",
  top: 60,
  right: 24,
  width: 40,
  height: 40,
  borderRadius: 20,
  backgroundColor: "rgba(255,255,255,0.15)",
  justifyContent: "center",
  alignItems: "center",
  zIndex: 10,
},
photoAgrandiePreview: {
  width: "100%",
  height: "80%",
},
blockOverlay: {
  flex: 1,
  backgroundColor: "rgba(0,0,0,0.9)",
  justifyContent: "center",
  alignItems: "center",
  padding: spacing.xxl,
},
blockCard: {
  backgroundColor: colors.surface,
  borderRadius: radius.lg,
  padding: spacing.xxxl,
  alignItems: "center",
  borderWidth: 1,
  borderColor: colors.dangerBg,
  width: "100%",
},
blockIconCircle: {
  width: 56, height: 56, borderRadius: radius.xl, backgroundColor: colors.dangerBgSoft,
  justifyContent: "center", alignItems: "center", marginBottom: spacing.lg,
},
blockTitle: { fontSize: 18, fontWeight: "700", color: colors.textPrimary, marginBottom: spacing.sm },
blockSubtitle: { fontSize: 13, color: colors.textSecondary, textAlign: "center", marginBottom: spacing.xl },
blockCountdown: { fontSize: 48, fontWeight: "800", color: colors.danger },
blockHint: { fontSize: 11, color: colors.textMuted, marginTop: spacing.sm },
});