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
  Image,
} from "react-native";
import { useRouter, useLocalSearchParams } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import * as ImagePicker from "expo-image-picker";
import { getUnProduitParNom, modifierProduitPartout, uploaderPhotoProduit } from "../lib/api";
import { colors, radius, spacing, shadow } from "../lib/theme";

export default function AdminProduitUniqueEditScreen() {
  const router = useRouter();
  const params = useLocalSearchParams<{ nom: string }>();

  const [chargement, setChargement] = useState(true);
  const [nombreBoutiques, setNombreBoutiques] = useState(0);
  const [prixAchat, setPrixAchat] = useState("");
  const [prixVente, setPrixVente] = useState("");
  const [photoUri, setPhotoUri] = useState<string | null>(null);
  const [nouvellePhoto, setNouvellePhoto] = useState(false);
  const [loading, setLoading] = useState(false);
  const [uploadPhoto, setUploadPhoto] = useState(false);

  useEffect(() => {
    charger();
  }, []);

  async function charger() {
    setChargement(true);
    try {
      const produit = await getUnProduitParNom(params.nom);
      setPrixAchat(String(produit.prix_achat));
      setPrixVente(String(produit.prix_vente));
      setPhotoUri(produit.photo_url || null);
    } catch (e) {
      Alert.alert("Erreur", String(e));
    } finally {
      setChargement(false);
    }
  }

  async function choisirDepuisGalerie() {
    const permission = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (!permission.granted) {
      Alert.alert("Permission refusée", "Autorisez l'accès à vos photos pour continuer.");
      return;
    }

    const resultat = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ImagePicker.MediaTypeOptions.Images,
      allowsEditing: true,
      aspect: [1, 1],
      quality: 0.7,
    });

    if (!resultat.canceled && resultat.assets[0]) {
      setPhotoUri(resultat.assets[0].uri);
      setNouvellePhoto(true);
    }
  }

  async function prendrePhoto() {
    const permission = await ImagePicker.requestCameraPermissionsAsync();
    if (!permission.granted) {
      Alert.alert("Permission refusée", "Autorisez l'accès à la caméra pour continuer.");
      return;
    }

    const resultat = await ImagePicker.launchCameraAsync({
      quality: 0.5,
      exif: false,
    });

    if (!resultat.canceled && resultat.assets[0]) {
      setPhotoUri(resultat.assets[0].uri);
      setNouvellePhoto(true);
    }
  }

  function choisirPhoto() {
    Alert.alert("Photo du produit", "Choisissez une option", [
      { text: "Prendre une photo", onPress: prendrePhoto },
      { text: "Choisir depuis la galerie", onPress: choisirDepuisGalerie },
      { text: "Annuler", style: "cancel" },
    ]);
  }

  async function handleEnregistrer() {
    if (!prixAchat || !prixVente) {
      Alert.alert("Champs manquants", "Merci de remplir les prix.");
      return;
    }

    Alert.alert(
      "Confirmer la modification",
      "Ces changements s'appliqueront à toutes les boutiques vendant ce produit. Continuer ?",
      [
        { text: "Annuler", style: "cancel" },
        {
          text: "Confirmer",
          onPress: async () => {
            setLoading(true);
            try {
              let photoUrlFinale = photoUri;

              if (nouvellePhoto && photoUri) {
                setUploadPhoto(true);
                photoUrlFinale = await uploaderPhotoProduit(photoUri);
                setUploadPhoto(false);
              }

              await modifierProduitPartout(
                params.nom,
                parseFloat(prixAchat),
                parseFloat(prixVente),
                photoUrlFinale
              );

              Alert.alert("Produit modifié", "Les changements ont été appliqués partout.", [
                { text: "OK", onPress: () => router.back() },
              ]);
            } catch (e) {
              Alert.alert("Erreur", String(e));
            } finally {
              setLoading(false);
              setUploadPhoto(false);
            }
          },
        },
      ]
    );
  }

  if (chargement) {
    return (
      <View style={styles.center}>
        <ActivityIndicator color={colors.accent} />
      </View>
    );
  }

  return (
    <KeyboardAvoidingView
      style={styles.container}
      behavior={Platform.OS === "ios" ? "padding" : undefined}
    >
      <ScrollView contentContainerStyle={{ paddingBottom: 40 }} keyboardShouldPersistTaps="handled">
        <View style={styles.header}>
          <TouchableOpacity
            onPress={() => (router.canGoBack() ? router.back() : router.replace("/admin-dashboard"))}
            style={styles.backButton}
          >
            <Ionicons name="chevron-back" size={22} color={colors.textPrimary} />
          </TouchableOpacity>
          <View>
            <Text style={styles.title}>{params.nom}</Text>
            <Text style={styles.subtitle}>Modification globale du produit</Text>
          </View>
        </View>

        <TouchableOpacity style={styles.photoBox} onPress={choisirPhoto}>
          {photoUri ? (
            <Image source={{ uri: photoUri }} style={styles.photoPreview} />
          ) : (
            <>
              <Ionicons name="camera-outline" size={28} color={colors.textMuted} />
              <Text style={styles.photoBoxText}>Ajouter une photo</Text>
            </>
          )}
          <View style={styles.photoEditBadge}>
            <Ionicons name="pencil" size={12} color="#000" />
          </View>
        </TouchableOpacity>

        <View style={styles.infoBox}>
          <Ionicons name="information-circle-outline" size={18} color={colors.accent} />
          <Text style={styles.infoText}>
            Les changements de prix et de photo s'appliqueront à toutes les boutiques
            qui vendent ce produit. La quantité en stock de chaque boutique n'est pas modifiée.
          </Text>
        </View>

        <Text style={styles.label}>Prix d'achat</Text>
        <TextInput
          style={styles.input}
          value={prixAchat}
          onChangeText={setPrixAchat}
          keyboardType="numeric"
          placeholderTextColor={colors.textMuted}
        />

        <Text style={styles.label}>Prix de vente</Text>
        <TextInput
          style={styles.input}
          value={prixVente}
          onChangeText={setPrixVente}
          keyboardType="numeric"
          placeholderTextColor={colors.textMuted}
        />

        <TouchableOpacity style={styles.button} onPress={handleEnregistrer} disabled={loading}>
          {loading ? (
            <ActivityIndicator color="#000" />
          ) : (
            <>
              <Ionicons name="checkmark-circle-outline" size={18} color="#000" />
              <Text style={styles.buttonText}>Enregistrer partout</Text>
            </>
          )}
        </TouchableOpacity>
      </ScrollView>
    </KeyboardAvoidingView>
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
  title: { fontSize: 17, fontWeight: "700", color: colors.textPrimary },
  subtitle: { fontSize: 12, color: colors.textSecondary, marginTop: 1 },

  photoBox: {
    width: 100, height: 100, borderRadius: radius.md, backgroundColor: colors.surfaceAlt,
    borderWidth: 1, borderColor: colors.borderStrong, borderStyle: "dashed",
    justifyContent: "center", alignItems: "center", alignSelf: "center", marginBottom: spacing.xl,
    overflow: "hidden", position: "relative",
  },
  photoPreview: { width: "100%", height: "100%" },
  photoBoxText: { fontSize: 10, color: colors.textMuted, marginTop: 4, textAlign: "center" },
  photoEditBadge: {
    position: "absolute", bottom: 4, right: 4, width: 22, height: 22, borderRadius: 11,
    backgroundColor: colors.accent, justifyContent: "center", alignItems: "center",
  },

  infoBox: {
    flexDirection: "row", gap: spacing.sm, backgroundColor: colors.accentSoft,
    borderRadius: radius.sm + 2, padding: spacing.md, marginBottom: spacing.xl,
    borderWidth: 1, borderColor: colors.accentSoftBorder,
  },
  infoText: { color: colors.accent, fontSize: 12, flex: 1, lineHeight: 17, opacity: 0.85 },

  label: { fontSize: 13, color: colors.textSecondary, marginBottom: spacing.sm },
  input: {
    backgroundColor: colors.surfaceAlt, borderWidth: 1, borderColor: colors.borderStrong,
    borderRadius: radius.sm, padding: spacing.md, color: colors.textPrimary, marginBottom: spacing.lg, fontSize: 15,
  },

  button: {
    flexDirection: "row", backgroundColor: colors.accent, borderRadius: radius.sm, padding: spacing.md + 2,
    alignItems: "center", justifyContent: "center", gap: spacing.sm, marginTop: spacing.xs,
    ...shadow.accent,
  },
  buttonText: { color: "#000", fontWeight: "700", fontSize: 15 },
});