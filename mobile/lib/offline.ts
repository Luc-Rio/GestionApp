import AsyncStorage from "@react-native-async-storage/async-storage";
import NetInfo from "@react-native-community/netinfo";
import { supabase } from "./supabase";

const CACHE_PRODUITS_KEY = "cache_produits_";
const FILE_VENTES_KEY = "file_ventes_attente";

export interface ProduitCache {
  id: string;
  nom: string;
  prix_vente: number;
  prix_achat: number;
  quantite: number;
  seuil_alerte: number;
  photo_url: string | null;
}

export interface VenteEnAttente {
  idLocal: string;
  produitId: string;
  produitNom: string;
  boutiqueId: string;
  quantiteVendue: number;
  prixVente: number;
  prixAchat: number;
  dateCreation: string;
}

// ============================
// Vérifie l'état de connexion
// ============================
export async function estEnLigne(): Promise<boolean> {
  const state = await NetInfo.fetch();
  return !!(state.isConnected && state.isInternetReachable !== false);
}

export function ecouterConnexion(callback: (enLigne: boolean) => void) {
  return NetInfo.addEventListener((state) => {
    callback(!!(state.isConnected && state.isInternetReachable !== false));
  });
}

// ============================
// Cache des produits
// ============================
export async function sauvegarderProduitsEnCache(boutiqueId: string, produits: ProduitCache[]) {
  await AsyncStorage.setItem(CACHE_PRODUITS_KEY + boutiqueId, JSON.stringify(produits));
}

export async function getProduitsDepuisCache(boutiqueId: string): Promise<ProduitCache[]> {
  const data = await AsyncStorage.getItem(CACHE_PRODUITS_KEY + boutiqueId);
  return data ? JSON.parse(data) : [];
}

// ============================
// File d'attente des ventes hors-ligne
// ============================
export async function ajouterVenteEnAttente(vente: VenteEnAttente) {
  const file = await getFileVentes();
  file.push(vente);
  await AsyncStorage.setItem(FILE_VENTES_KEY, JSON.stringify(file));
}

export async function getFileVentes(): Promise<VenteEnAttente[]> {
  const data = await AsyncStorage.getItem(FILE_VENTES_KEY);
  return data ? JSON.parse(data) : [];
}

async function retirerVenteDeLaFile(idLocal: string) {
  const file = await getFileVentes();
  const nouvelleFile = file.filter((v) => v.idLocal !== idLocal);
  await AsyncStorage.setItem(FILE_VENTES_KEY, JSON.stringify(nouvelleFile));
}

// ============================
// Synchronisation
// ============================
export async function synchroniserVentesEnAttente(): Promise<{ reussies: number; echouees: number }> {
  const file = await getFileVentes();
  let reussies = 0;
  let echouees = 0;

  for (const vente of file) {
    try {
      // Récupère la quantité actuelle réelle en base (pas celle du cache, potentiellement périmée)
      const { data: produitActuel, error: readError } = await supabase
        .from("produits")
        .select("quantite")
        .eq("id", vente.produitId)
        .single();

      if (readError || !produitActuel) throw new Error("Produit introuvable");

      const nouvelleQuantite = produitActuel.quantite - vente.quantiteVendue;

      const { error: updateError } = await supabase
        .from("produits")
        .update({ quantite: Math.max(0, nouvelleQuantite) })
        .eq("id", vente.produitId);

      if (updateError) throw updateError;

      const { error: insertError } = await supabase.from("ventes").insert({
        produit_id: vente.produitId,
        produit_nom: vente.produitNom,
        boutique_id: vente.boutiqueId,
        quantite_vendue: vente.quantiteVendue,
        prix_applique: vente.prixVente,
        prix_achat_applique: vente.prixAchat,
        created_at: vente.dateCreation,
      });

      if (insertError) throw insertError;

      await retirerVenteDeLaFile(vente.idLocal);
      reussies++;
    } catch (e) {
      echouees++;
    }
  }

  return { reussies, echouees };
}

export async function getNombreVentesEnAttente(): Promise<number> {
  const file = await getFileVentes();
  return file.length;
}