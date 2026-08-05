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
import { useRouter } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import { creerProduitAdmin, getAllBoutiques, uploaderPhotoProduit } from "../lib/api";
import { colors, radius, spacing } from "../lib/theme";
import * as ImagePicker from "expo-image-picker";


interface Boutique {
  id: string;
  nom: string;
}

export default function AdminProduitFormScreen() {
  const router = useRouter();
  const [boutiques, setBoutiques] = useState<Boutique[]>([]);
  const [boutiqueIds, setBoutiqueIds] = useState<string[]>([]);
  const [nom, setNom] = useState("");
  const [prixAchat, setPrixAchat] = useState("");
  const [prixVente, setPrixVente] = useState("");
  const [quantite, setQuantite] = useState("");
  const [loading, setLoading] = useState(false);
  const [photoUri, setPhotoUri] = useState<string | null>(null);
  const [nouvellePhoto, setNouvellePhoto] = useState(false);
  const [uploadPhoto, setUploadPhoto] = useState(false);

  useEffect(() => {
    getAllBoutiques().then(setBoutiques);
  }, []);

  function toggleBoutique(id: string) {
    setBoutiqueIds((prev) =>
      prev.includes(id) ? prev.filter((b) => b !== id) : [...prev, id]
    );
  }

  function toutSelectionner() {
    setBoutiqueIds(boutiqueIds.length === boutiques.length ? [] : boutiques.map((b) => b.id));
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

  async function handleCreer() {
    if (!nom || !prixAchat || !prixVente || !quantite || boutiqueIds.length === 0) {
      Alert.alert("Champs manquants", "Merci de remplir tous les champs et choisir au moins une boutique.");
      return;
    }

    setLoading(true);
    try {
      let photoUrl: string | null = null;

      if (photoUri) {
        setUploadPhoto(true);
        photoUrl = await uploaderPhotoProduit(photoUri);
        setUploadPhoto(false);
      }

      const { crees, incrementes } = await creerProduitAdmin(
        nom.trim(),
        parseFloat(prixAchat),
        parseFloat(prixVente),
        parseInt(quantite, 10),
        boutiqueIds,
        photoUrl
      );

      const parties = [];
      if (crees > 0) parties.push(`${crees} créé${crees > 1 ? "s" : ""}`);
      if (incrementes > 0) parties.push(`${incrementes} stock incrémenté${incrementes > 1 ? "s" : ""}`);

      Alert.alert("Terminé", `${nom} : ${parties.join(", ")}.`, [
        { text: "OK", onPress: () => router.back() },
      ]);
    } catch (e) {
      Alert.alert("Erreur", String(e));
    } finally {
      setLoading(false);
      setUploadPhoto(false);
    }
  }

  const toutesSelectionnees = boutiqueIds.length === boutiques.length && boutiques.length > 0;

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
          <Text style={styles.title}>Nouveau produit</Text>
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
        </TouchableOpacity>

        <View style={styles.labelRow}>
          <Text style={styles.label}>Boutiques concernées</Text>
          <TouchableOpacity onPress={toutSelectionner}>
            <Text style={styles.selectAllText}>
              {toutesSelectionnees ? "Tout désélectionner" : "Tout sélectionner"}
            </Text>
          </TouchableOpacity>
        </View>

        <View style={styles.boutiqueList}>
          {boutiques.map((b) => {
            const active = boutiqueIds.includes(b.id);
            return (
              <TouchableOpacity
                key={b.id}
                style={[styles.boutiqueChip, active && styles.boutiqueChipActive]}
                onPress={() => toggleBoutique(b.id)}
              >
                {active && (
                  <Ionicons name="checkmark" size={14} color="#000" style={{ marginRight: 4 }} />
                )}
                <Text style={[styles.boutiqueChipText, active && styles.boutiqueChipTextActive]}>
                  {b.nom}
                </Text>
              </TouchableOpacity>
            );
          })}
        </View>
        {boutiqueIds.length > 0 && (
          <Text style={styles.selectionCount}>
            {boutiqueIds.length} boutique{boutiqueIds.length > 1 ? "s" : ""} sélectionnée
            {boutiqueIds.length > 1 ? "s" : ""}
          </Text>
        )}

        <Text style={styles.label}>Nom du produit</Text>
        <TextInput
          style={styles.input}
          placeholder="Huile 1L"
          placeholderTextColor={colors.textMuted}
          value={nom}
          onChangeText={setNom}
        />

        <View style={styles.rowFields}>
          <View style={{ flex: 1 }}>
            <Text style={styles.label}>Prix d'achat</Text>
            <TextInput
              style={styles.input}
              placeholder="6800"
              placeholderTextColor={colors.textMuted}
              value={prixAchat}
              onChangeText={setPrixAchat}
              keyboardType="numeric"
            />
          </View>
          <View style={{ flex: 1 }}>
            <Text style={styles.label}>Prix de vente</Text>
            <TextInput
              style={styles.input}
              placeholder="8500"
              placeholderTextColor={colors.textMuted}
              value={prixVente}
              onChangeText={setPrixVente}
              keyboardType="numeric"
            />
          </View>
        </View>

        <Text style={styles.label}>Quantité initiale (par boutique)</Text>
        <TextInput
          style={styles.input}
          placeholder="30"
          placeholderTextColor={colors.textMuted}
          value={quantite}
          onChangeText={setQuantite}
          keyboardType="numeric"
        />

        <TouchableOpacity style={styles.button} onPress={handleCreer} disabled={loading}>
          {loading ? (
            <>
              <ActivityIndicator color="#000" />
              {uploadPhoto && <Text style={styles.buttonText}>Envoi de la photo...</Text>}
            </>
          ) : (
            <>
              <Ionicons name="add-circle-outline" size={18} color="#000" />
              <Text style={styles.buttonText}>Créer le produit</Text>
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

  labelRow: { flexDirection: "row", justifyContent: "space-between", alignItems: "center", marginBottom: spacing.sm },
  label: { fontSize: 13, color: colors.textSecondary, marginBottom: spacing.sm, marginTop: spacing.xs },
  selectAllText: { fontSize: 12, color: colors.accent, fontWeight: "600" },

  boutiqueList: { flexDirection: "row", flexWrap: "wrap", gap: spacing.sm, marginBottom: spacing.sm },
  boutiqueChip: {
    flexDirection: "row", alignItems: "center",
    paddingVertical: 9, paddingHorizontal: spacing.lg, borderRadius: radius.full,
    backgroundColor: colors.surfaceAlt, borderWidth: 1, borderColor: colors.borderStrong,
  },
  boutiqueChipActive: { backgroundColor: colors.accent, borderColor: colors.accent },
  boutiqueChipText: { color: colors.textSecondary, fontSize: 13, fontWeight: "500" },
  boutiqueChipTextActive: { color: "#000", fontWeight: "700" },
  selectionCount: { fontSize: 12, color: colors.textMuted, marginBottom: spacing.lg },

  rowFields: { flexDirection: "row", gap: spacing.md },

  input: {
    backgroundColor: colors.surfaceAlt, borderWidth: 1, borderColor: colors.borderStrong, borderRadius: radius.sm,
    padding: spacing.md, color: colors.textPrimary, marginBottom: spacing.lg, fontSize: 15,
  },
  button: {
    backgroundColor: colors.accent, borderRadius: radius.sm, padding: spacing.md + 2,
    alignItems: "center", marginTop: spacing.xs,
    shadowColor: colors.accent, shadowOpacity: 0.3, shadowRadius: 10, shadowOffset: { width: 0, height: 4 },
    elevation: 4,
  },
  buttonText: { color: "#000", fontWeight: "700", fontSize: 15 },

photoBox: {
  width: 100, height: 100, borderRadius: radius.md, backgroundColor: colors.surfaceAlt,
  borderWidth: 1, borderColor: colors.borderStrong, borderStyle: "dashed",
  justifyContent: "center", alignItems: "center", alignSelf: "center", marginBottom: spacing.xl,
  overflow: "hidden",
},
photoPreview: { width: "100%", height: "100%" },
photoBoxText: { fontSize: 10, color: colors.textMuted, marginTop: 4, textAlign: "center" },
});