import { useState } from "react";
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
import { modifierProduitAdmin, supprimerProduitAdmin, uploaderPhotoProduit } from "../lib/api";
import { colors, radius, spacing, shadow } from "../lib/theme";

export default function AdminProduitEditScreen() {
  const router = useRouter();
  const params = useLocalSearchParams<{
    id: string;
    nom: string;
    prixAchat: string;
    prixVente: string;
    quantite: string;
    seuilAlerte: string;
    boutiqueNom: string;
    photoUrl: string;
  }>();

  const [nom, setNom] = useState(params.nom || "");
  const [prixAchat, setPrixAchat] = useState(params.prixAchat || "");
  const [prixVente, setPrixVente] = useState(params.prixVente || "");
  const [quantite, setQuantite] = useState(params.quantite || "");
  const [seuilAlerte, setSeuilAlerte] = useState(params.seuilAlerte || "5");
  const [loading, setLoading] = useState(false);
  const [suppression, setSuppression] = useState(false);
  const [photoUri, setPhotoUri] = useState<string | null>(params.photoUrl || null);
  const [nouvellePhoto, setNouvellePhoto] = useState(false);
  const [uploadPhoto, setUploadPhoto] = useState(false);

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

  async function handleModifier() {
    if (!nom || !prixAchat || !prixVente || !quantite) {
      Alert.alert("Champs manquants", "Merci de remplir tous les champs.");
      return;
    }

    setLoading(true);
    try {
      let photoUrlFinale = photoUri;

      if (nouvellePhoto && photoUri) {
        setUploadPhoto(true);
        photoUrlFinale = await uploaderPhotoProduit(photoUri);
        setUploadPhoto(false);
      }

      await modifierProduitAdmin(
        params.id,
        nom.trim(),
        parseFloat(prixAchat),
        parseFloat(prixVente),
        parseInt(quantite, 10),
        parseInt(seuilAlerte, 10) || 5,
        photoUrlFinale
      );
      Alert.alert("Produit modifié", "Les changements ont été enregistrés.", [
        { text: "OK", onPress: () => router.back() },
      ]);
    } catch (e) {
      Alert.alert("Erreur", String(e));
    } finally {
      setLoading(false);
      setUploadPhoto(false);
    }
  }

  function handleSupprimer() {
    Alert.alert(
      "Supprimer ce produit",
      `Voulez-vous vraiment supprimer "${nom}" ? Cette action est irréversible.`,
      [
        { text: "Annuler", style: "cancel" },
        {
          text: "Supprimer",
          style: "destructive",
          onPress: async () => {
            setSuppression(true);
            try {
              await supprimerProduitAdmin(params.id);
              Alert.alert("Produit supprimé", "", [
                { text: "OK", onPress: () => router.back() },
              ]);
            } catch (e) {
              Alert.alert("Erreur", String(e));
            } finally {
              setSuppression(false);
            }
          },
        },
      ]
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
            onPress={() => (router.canGoBack() ? router.back() : router.replace("/"))}
            style={styles.backButton}
          >
            <Ionicons name="chevron-back" size={22} color={colors.textPrimary} />
          </TouchableOpacity>
          <View>
            <Text style={styles.title}>Modifier le produit</Text>
            <Text style={styles.subtitle}>{params.boutiqueNom}</Text>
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

        <Text style={styles.label}>Nom du produit</Text>
        <TextInput style={styles.input} value={nom} onChangeText={setNom} placeholderTextColor={colors.textMuted} />

        <View style={styles.rowFields}>
          <View style={{ flex: 1 }}>
            <Text style={styles.label}>Prix d'achat</Text>
            <TextInput
              style={styles.input}
              value={prixAchat}
              onChangeText={setPrixAchat}
              keyboardType="numeric"
              placeholderTextColor={colors.textMuted}
            />
          </View>
          <View style={{ flex: 1 }}>
            <Text style={styles.label}>Prix de vente</Text>
            <TextInput
              style={styles.input}
              value={prixVente}
              onChangeText={setPrixVente}
              keyboardType="numeric"
              placeholderTextColor={colors.textMuted}
            />
          </View>
        </View>

        <View style={styles.rowFields}>
          <View style={{ flex: 1 }}>
            <Text style={styles.label}>Quantité en stock</Text>
            <TextInput
              style={styles.input}
              value={quantite}
              onChangeText={setQuantite}
              keyboardType="numeric"
              placeholderTextColor={colors.textMuted}
            />
          </View>
          <View style={{ flex: 1 }}>
            <Text style={styles.label}>Seuil d'alerte</Text>
            <TextInput
              style={styles.input}
              value={seuilAlerte}
              onChangeText={setSeuilAlerte}
              keyboardType="numeric"
              placeholderTextColor={colors.textMuted}
            />
          </View>
        </View>

        <TouchableOpacity style={styles.button} onPress={handleModifier} disabled={loading}>
          {loading ? (
            <ActivityIndicator color="#000" />
          ) : (
            <>
              <Ionicons name="checkmark-circle-outline" size={18} color="#000" />
              <Text style={styles.buttonText}>Enregistrer les modifications</Text>
            </>
          )}
        </TouchableOpacity>

        <TouchableOpacity style={styles.deleteButton} onPress={handleSupprimer} disabled={suppression}>
          {suppression ? (
            <ActivityIndicator color={colors.danger} />
          ) : (
            <>
              <Ionicons name="trash-outline" size={17} color={colors.danger} />
              <Text style={styles.deleteButtonText}>Supprimer ce produit</Text>
            </>
          )}
        </TouchableOpacity>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.bg, paddingHorizontal: spacing.xl, paddingTop: 60 },
  header: { flexDirection: "row", alignItems: "center", gap: spacing.md, marginBottom: spacing.xl },
  backButton: {
    width: 36, height: 36, borderRadius: radius.sm, backgroundColor: colors.surface,
    borderWidth: 1, borderColor: colors.border, justifyContent: "center", alignItems: "center",
  },
  title: { fontSize: 18, fontWeight: "700", color: colors.textPrimary },
  subtitle: { fontSize: 12, color: colors.textSecondary, marginTop: 1 },

  label: { fontSize: 13, color: colors.textSecondary, marginBottom: spacing.sm, marginTop: spacing.xs },
  input: {
    backgroundColor: colors.surfaceAlt, borderWidth: 1, borderColor: colors.borderStrong, borderRadius: radius.sm,
    padding: spacing.md, color: colors.textPrimary, marginBottom: spacing.lg, fontSize: 15,
  },
  rowFields: { flexDirection: "row", gap: spacing.md },

  button: {
    flexDirection: "row", backgroundColor: colors.accent, borderRadius: radius.sm, padding: spacing.md + 2,
    alignItems: "center", justifyContent: "center", gap: spacing.sm, marginTop: spacing.xs,
    ...shadow.accent,
  },
  buttonText: { color: "#000", fontWeight: "700", fontSize: 15 },

  deleteButton: {
    flexDirection: "row", backgroundColor: colors.dangerBg, borderRadius: radius.sm, padding: spacing.md + 2,
    alignItems: "center", justifyContent: "center", gap: spacing.sm, marginTop: spacing.md,
    borderWidth: 1, borderColor: colors.dangerBgSoft,
  },
  deleteButtonText: { color: colors.danger, fontWeight: "600", fontSize: 14 },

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
});