import { useEffect, useState, useRef } from "react";
import {
  View,
  Text,
  FlatList,
  TextInput,
  TouchableOpacity,
  StyleSheet,
  ActivityIndicator,
  Alert,
  KeyboardAvoidingView,
  Platform,
  Modal,
} from "react-native";
import { useRouter } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import { useAuth } from "../lib/AuthContext";
import {
  getFluxMessages,
  envoyerMessageTexte,
  transfererProduit,
  MessageFlux,
} from "../lib/api";
import { colors, radius, spacing } from "../lib/theme";
import { supabase } from "../lib/supabase";
import { Keyboard } from "react-native";

export default function MessagerieScreen() {
  const { boutique, admin } = useAuth();
  const router = useRouter();
  const listRef = useRef<FlatList>(null);

  const [messages, setMessages] = useState<MessageFlux[]>([]);
  const [texte, setTexte] = useState("");
  const [loading, setLoading] = useState(true);
  const [envoi, setEnvoi] = useState(false);
  const [menuOuvert, setMenuOuvert] = useState(false);
  const [transferEnCours, setTransferEnCours] = useState<string | null>(null);

  useEffect(() => {
    const sub = Keyboard.addListener("keyboardDidShow", () => {
      setTimeout(() => listRef.current?.scrollToEnd({ animated: true }), 100);
    });

    return () => sub.remove();
  }, []);

  useEffect(() => {
    charger();

    const canal = supabase
      .channel("messagerie-realtime")
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "messages_demande" },
        () => {
          charger(true);
        }
      )
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "demandes_produits" },
        () => {
          charger(true);
        }
      )
      .subscribe();

    return () => {
      supabase.removeChannel(canal);
    };
  }, []);

  async function charger(silencieux = false) {
    if (!silencieux) setLoading(true);
    try {
      const data = await getFluxMessages();
      setMessages(data);
    } finally {
      if (!silencieux) setLoading(false);
    }
  }

  async function handleEnvoyer() {
    if (!texte.trim()) return;
    setEnvoi(true);
    try {
      await envoyerMessageTexte(texte.trim(), boutique ? boutique.id : null, !!admin);
      setTexte("");
      const data = await getFluxMessages();
      setMessages(data);
      setTimeout(() => listRef.current?.scrollToEnd({ animated: true }), 100);
    } catch (e) {
      Alert.alert("Erreur", String(e));
    } finally {
      setEnvoi(false);
    }
  }

  function handleTransferer(item: MessageFlux) {
    if (!boutique || !item.demande) return;
    const d = item.demande;

    if (d.boutiqueDemandeuseId === boutique.id) {
      Alert.alert("Impossible", "Vous ne pouvez pas transférer votre propre demande.");
      return;
    }

    Alert.alert(
      "Transférer le produit",
      `Confirmer l'envoi de ${d.quantite} × ${d.produitNom} depuis votre boutique ?`,
      [
        { text: "Annuler", style: "cancel" },
        {
          text: "Confirmer",
          onPress: async () => {
            setTransferEnCours(d.id);
            try {
              await transfererProduit(
                d.id,
                d.produitNom,
                d.quantite,
                d.boutiqueDemandeuseId,
                boutique.id
              );
              const data = await getFluxMessages();
              setMessages(data);
              Alert.alert("Transfert effectué", "Les stocks ont été mis à jour.");
            } catch (e) {
              Alert.alert("Erreur", String(e));
              const data = await getFluxMessages();
              setMessages(data);
            } finally {
              setTransferEnCours(null);
            }
          },
        },
      ]
    );
  }

  if (loading) {
    return (
      <View style={styles.center}>
        <ActivityIndicator color={colors.accent} />
      </View>
    );
  }

  return (
    <KeyboardAvoidingView
      style={styles.container}
      behavior={Platform.OS === "ios" ? "padding" : "height"}
      keyboardVerticalOffset={Platform.OS === "ios" ? 90 : 20}
    >
      <View style={styles.header}>
        <TouchableOpacity
          onPress={() => (router.canGoBack() ? router.back() : router.replace("/"))}
          style={styles.backButton}
        >
          <Ionicons name="chevron-back" size={22} color={colors.textPrimary} />
        </TouchableOpacity>
        <View style={{ flex: 1 }}>
          <Text style={styles.title}>Messagerie</Text>
          <Text style={styles.subtitle}>Toutes les boutiques</Text>
        </View>
        <TouchableOpacity onPress={charger} style={styles.backButton}>
          <Ionicons name="refresh" size={20} color={colors.accent} />
        </TouchableOpacity>
      </View>

      <FlatList
        ref={listRef}
        data={messages}
        keyExtractor={(item) => item.id}
        contentContainerStyle={{ paddingVertical: spacing.md, flexGrow: 1 }}
        onContentSizeChange={() => listRef.current?.scrollToEnd({ animated: false })}
        ListEmptyComponent={
          <View style={styles.emptyBox}>
            <Ionicons name="chatbubbles-outline" size={28} color={colors.border} />
            <Text style={styles.empty}>Aucun message pour le moment.</Text>
          </View>
        }
        renderItem={({ item }) => {
          const estMoi = boutique && item.boutique_id === boutique.id;

          if (item.demande) {
            const d = item.demande;
            const dejaResolue = d.statut === "resolue";
            return (
              <View style={[styles.demandeCard, estMoi && styles.demandeCardMine]}>
                <Text style={styles.messageAuteur}>{item.boutiqueNom}</Text>
                <View style={styles.demandeRow}>
                  <Ionicons name="cube-outline" size={16} color={colors.accent} />
                  <Text style={styles.demandeTexte}>
                    Recherche {d.quantite} × {d.produitNom}
                  </Text>
                </View>
                {dejaResolue ? (
                  <View style={styles.demandeResoluePill}>
                    <Ionicons name="checkmark-circle" size={13} color={colors.textMuted} />
                    <Text style={styles.demandeResolueText}>
                      Transféré par {d.boutiqueFournisseuseNom}
                    </Text>
                  </View>
                ) : boutique && d.boutiqueDemandeuseId !== boutique.id ? (
                  <TouchableOpacity
                    style={styles.transfererButton}
                    onPress={() => handleTransferer(item)}
                    disabled={transferEnCours === d.id}
                  >
                    {transferEnCours === d.id ? (
                      <ActivityIndicator size="small" color="#000" />
                    ) : (
                      <>
                        <Ionicons name="swap-horizontal" size={15} color="#000" />
                        <Text style={styles.transfererButtonText}>Transférer</Text>
                      </>
                    )}
                  </TouchableOpacity>
                ) : (
                  <Text style={styles.demandeEnAttente}>En attente d'une boutique...</Text>
                )}
              </View>
            );
          }

          return (
            <View
              style={[
                styles.messageBubble,
                estMoi ? styles.messageBubbleMine : styles.messageBubbleOther,
              ]}
            >
              <Text style={styles.messageAuteur}>{item.boutiqueNom}</Text>
              <Text style={styles.messageTexte}>{item.contenu}</Text>
            </View>
          );
        }}
      />

      <View style={styles.inputBar}>
        <TouchableOpacity style={styles.plusButton} onPress={() => setMenuOuvert(true)}>
          <Ionicons name="add" size={22} color={colors.accent} />
        </TouchableOpacity>
        <TextInput
          style={styles.input}
          placeholder="Écrire un message..."
          placeholderTextColor={colors.textMuted}
          value={texte}
          onChangeText={setTexte}
          multiline
        />
        <TouchableOpacity style={styles.sendButton} onPress={handleEnvoyer} disabled={envoi}>
          {envoi ? (
            <ActivityIndicator size="small" color="#000" />
          ) : (
            <Ionicons name="send" size={17} color="#000" />
          )}
        </TouchableOpacity>
      </View>

      {/* Menu "+" */}
      <Modal visible={menuOuvert} transparent animationType="fade" onRequestClose={() => setMenuOuvert(false)}>
        <TouchableOpacity
          style={styles.menuOverlay}
          activeOpacity={1}
          onPress={() => setMenuOuvert(false)}
        >
          <View style={styles.menuCard}>
            <TouchableOpacity
              style={styles.menuOption}
              onPress={() => {
                setMenuOuvert(false);
                router.push("/messagerie-nouvelle");
              }}
            >
              <View style={styles.menuIconBox}>
                <Ionicons name="cube" size={18} color="#000" />
              </View>
              <View>
                <Text style={styles.menuOptionTitle}>Demande de produit</Text>
                <Text style={styles.menuOptionSub}>Rechercher un produit en rupture</Text>
              </View>
            </TouchableOpacity>
          </View>
        </TouchableOpacity>
      </Modal>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.bg, paddingHorizontal: spacing.xl, paddingTop: 60 },
  center: { flex: 1, backgroundColor: colors.bg, justifyContent: "center", alignItems: "center" },

  header: { flexDirection: "row", alignItems: "center", gap: spacing.md, marginBottom: spacing.md },
  backButton: {
    width: 36, height: 36, borderRadius: radius.sm, backgroundColor: colors.surface,
    borderWidth: 1, borderColor: colors.border, justifyContent: "center", alignItems: "center",
  },
  title: { fontSize: 18, fontWeight: "700", color: colors.textPrimary },
  subtitle: { fontSize: 12, color: colors.textSecondary, marginTop: 1 },

  emptyBox: { alignItems: "center", marginTop: 60, gap: spacing.md },
  empty: { color: colors.textMuted, fontSize: 13 },

  messageBubble: { maxWidth: "80%", borderRadius: radius.md, padding: spacing.md, marginBottom: spacing.sm },
  messageBubbleMine: {
    alignSelf: "flex-end", backgroundColor: colors.accentSoft,
    borderWidth: 1, borderColor: colors.accentSoftBorder,
  },
  messageBubbleOther: {
    alignSelf: "flex-start", backgroundColor: colors.surface,
    borderWidth: 1, borderColor: colors.border,
  },
  messageAuteur: { fontSize: 10, color: colors.textMuted, marginBottom: 3, fontWeight: "700" },
  messageTexte: { fontSize: 13, color: colors.textPrimary, lineHeight: 18 },

  demandeCard: {
    alignSelf: "flex-start", maxWidth: "85%", backgroundColor: colors.surface,
    borderWidth: 1, borderColor: colors.accentSoftBorder, borderRadius: radius.md,
    padding: spacing.md, marginBottom: spacing.sm,
  },
  demandeCardMine: { alignSelf: "flex-end" },
  demandeRow: { flexDirection: "row", alignItems: "center", gap: spacing.sm, marginTop: 2, marginBottom: spacing.sm },
  demandeTexte: { color: colors.textPrimary, fontSize: 13, fontWeight: "600" },
  transfererButton: {
    flexDirection: "row", backgroundColor: colors.accent, borderRadius: radius.sm,
    paddingVertical: 8, paddingHorizontal: spacing.md, alignItems: "center",
    justifyContent: "center", gap: 6, alignSelf: "flex-start",
  },
  transfererButtonText: { color: "#000", fontWeight: "700", fontSize: 12 },
  demandeEnAttente: { fontSize: 11, color: colors.textMuted, fontStyle: "italic" },
  demandeResoluePill: {
    flexDirection: "row", alignItems: "center", gap: 4, backgroundColor: colors.surfaceAlt,
    paddingVertical: 5, paddingHorizontal: spacing.sm, borderRadius: radius.full, alignSelf: "flex-start",
  },
  demandeResolueText: { fontSize: 11, color: colors.textMuted },

  inputBar: {
    flexDirection: "row", alignItems: "flex-end", gap: spacing.sm,
    paddingVertical: spacing.md, paddingBottom: spacing.lg,
  },
  plusButton: {
    width: 40, height: 40, borderRadius: radius.sm, backgroundColor: colors.surface,
    borderWidth: 1, borderColor: colors.border, justifyContent: "center", alignItems: "center",
  },
  input: {
    flex: 1, backgroundColor: colors.surfaceAlt, borderWidth: 1, borderColor: colors.borderStrong,
    borderRadius: radius.md, paddingHorizontal: spacing.md, paddingVertical: spacing.sm + 2,
    color: colors.textPrimary, fontSize: 14, maxHeight: 100,
  },
  sendButton: {
    width: 40, height: 40, borderRadius: radius.sm, backgroundColor: colors.accent,
    justifyContent: "center", alignItems: "center",
  },

  menuOverlay: { flex: 1, backgroundColor: "rgba(0,0,0,0.6)", justifyContent: "flex-end" },
  menuCard: {
    backgroundColor: colors.surface, borderTopLeftRadius: radius.lg, borderTopRightRadius: radius.lg,
    padding: spacing.xl, borderWidth: 1, borderColor: colors.border, borderBottomWidth: 0,
  },
  menuOption: { flexDirection: "row", alignItems: "center", gap: spacing.md },
  menuIconBox: {
    width: 40, height: 40, borderRadius: radius.sm, backgroundColor: colors.accent,
    justifyContent: "center", alignItems: "center",
  },
  menuOptionTitle: { color: colors.textPrimary, fontSize: 15, fontWeight: "600" },
  menuOptionSub: { color: colors.textSecondary, fontSize: 12, marginTop: 1 },
});