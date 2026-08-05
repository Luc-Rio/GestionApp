import { supabase } from "./supabase";

export async function loginBoutique(identifiant: string, motDePasse: string) {
  const emailGenere = `boutique-${identifiant
    .toLowerCase()
    .trim()
    .replace(/\s+/g, "-")}@gestionapp.local`;

  const { data, error } = await supabase.auth.signInWithPassword({
    email: emailGenere,
    password: motDePasse,
  });

  if (error) {
    throw new Error("Identifiant ou mot de passe incorrect.");
  }

  const { data: boutique, error: boutiqueError } = await supabase
    .from("boutiques")
    .select("*")
    .eq("id", data.user.id)
    .single();

  if (boutiqueError || !boutique) {
    throw new Error("Boutique introuvable.");
  }

  if (!boutique.actif) {
    await supabase.auth.signOut();
    throw new Error("Compte bloqué par l'admin.");
  }

  return boutique;
}

export async function getProduitsByBoutique(boutiqueId: string) {
  const { data, error } = await supabase
    .from("produits")
    .select("*")
    .eq("boutique_id", boutiqueId)
    .order("nom");

  if (error) {
    throw new Error("Erreur lors de la récupération des produits.");
  }

  return data;
}

export async function vendreProduit(
  produitId: string,
  produitNom: string,
  boutiqueId: string,
  quantiteActuelle: number,
  quantiteVendue: number,
  prixVente: number,
  prixAchat: number
) {
  if (quantiteVendue > quantiteActuelle) {
    throw new Error("Stock insuffisant.");
  }

  const { error: updateError } = await supabase
    .from("produits")
    .update({ quantite: quantiteActuelle - quantiteVendue })
    .eq("id", produitId);

  if (updateError) {
    throw new Error("Erreur lors de la mise à jour du stock.");
  }

  const { error: venteError } = await supabase.from("ventes").insert({
    produit_id: produitId,
    produit_nom: produitNom,
    boutique_id: boutiqueId,
    quantite_vendue: quantiteVendue,
    prix_applique: prixVente,
    prix_achat_applique: prixAchat,
  });

  if (venteError) {
    throw new Error("Erreur lors de l'enregistrement de la vente.");
  }
}

export async function getStatistiquesParBoutique() {
  const dateReset = await getDerniereReinitialisation();

  let requeteVentes = supabase
    .from("ventes")
    .select("boutique_id, quantite_vendue, prix_applique, prix_achat_applique");
  if (dateReset) {
    requeteVentes = requeteVentes.gte("created_at", dateReset);
  }

  const [{ data: ventes, error: venteError }, boutiques] = await Promise.all([
    requeteVentes,
    getAllBoutiques(),
  ]);

  if (venteError) {
    throw new Error("Erreur lors de la récupération des statistiques.");
  }

  const stats = boutiques.map((b) => {
    const ventesBoutique = (ventes || []).filter((v) => v.boutique_id === b.id);
    const chiffreAffaires = ventesBoutique.reduce(
      (sum, v) => sum + v.quantite_vendue * v.prix_applique,
      0
    );
    const cout = ventesBoutique.reduce(
      (sum, v) => sum + v.quantite_vendue * (v.prix_achat_applique || 0),
      0
    );
    return {
      boutiqueId: b.id,
      nom: b.nom,
      chiffreAffaires,
      cout,
      marge: chiffreAffaires - cout,
      nombreVentes: ventesBoutique.length,
    };
  });

  return stats.sort((a, b) => b.chiffreAffaires - a.chiffreAffaires);
}

export async function getHistoriqueVentes(boutiqueId: string, dateDebut?: string) {
  const dateReset = await getDerniereReinitialisation();

  // Utilise la date la plus récente entre le filtre demandé et la dernière clôture mensuelle
  let dateEffective = dateDebut;
  if (dateReset && (!dateEffective || new Date(dateReset) > new Date(dateEffective))) {
    dateEffective = dateReset;
  }

  let query = supabase
    .from("ventes")
    .select("*")
    .eq("boutique_id", boutiqueId)
    .order("created_at", { ascending: false });

  if (dateEffective) {
    query = query.gte("created_at", dateEffective);
  }

  const { data, error } = await query;

  if (error) {
    throw new Error("Erreur lors de la récupération de l'historique.");
  }

  return data;
}

export async function getVentesDuJour(boutiqueId: string) {
  const debutJour = new Date();
  debutJour.setHours(0, 0, 0, 0);

  return getHistoriqueVentes(boutiqueId, debutJour.toISOString());
}

export async function cloturerJournee(
  boutiqueId: string,
  totalVentes: number,
  nombreArticles: number
) {
  const aujourdHui = new Date().toISOString().split("T")[0];

  const { error } = await supabase.from("factures_journalieres").insert({
    boutique_id: boutiqueId,
    date_facture: aujourdHui,
    total_ventes: totalVentes,
    nombre_articles_vendus: nombreArticles,
  });

  if (error) {
    throw new Error("Erreur lors de la clôture de la journée.");
  }
}

export async function loginAdmin(email: string, motDePasse: string) {
  const { data, error } = await supabase.auth.signInWithPassword({
    email,
    password: motDePasse,
  });

  if (error) {
    throw new Error("Email ou mot de passe incorrect.");
  }

  const { data: admin, error: adminError } = await supabase
    .from("admins")
    .select("*")
    .eq("id", data.user.id)
    .single();

  if (adminError || !admin) {
    throw new Error("Ce compte n'a pas les droits administrateur.");
  }

  return admin;
}

export async function getAllBoutiques() {
  const { data, error } = await supabase
    .from("boutiques")
    .select("*")
    .order("nom");

  if (error) {
    throw new Error("Erreur lors de la récupération des boutiques.");
  }

  return data;
}

export async function getAllProduits() {
  const { data, error } = await supabase
    .from("produits")
    .select("*, boutiques(nom)")
    .order("nom");

  if (error) {
    throw new Error("Erreur lors de la récupération des produits.");
  }

  return data;
}

export async function creerProduitAdmin(
  nom: string,
  prixAchat: number,
  prixVente: number,
  quantite: number,
  boutiqueIds: string[],
  photoUrl: string | null = null
): Promise<{ crees: number; incrementes: number }> {
  let crees = 0;
  let incrementes = 0;

  for (const boutiqueId of boutiqueIds) {
    const { data: existant, error: readError } = await supabase
      .from("produits")
      .select("id, quantite")
      .eq("nom", nom)
      .eq("boutique_id", boutiqueId)
      .maybeSingle();

    if (readError) {
      throw new Error("Erreur lors de la vérification du produit.");
    }

    let produitId: string;

    if (existant) {
      const updateData: any = {
        quantite: existant.quantite + quantite,
        prix_achat: prixAchat,
        prix_vente: prixVente,
        updated_at: new Date().toISOString(),
      };
      if (photoUrl) updateData.photo_url = photoUrl;

      const { error: updateError } = await supabase
        .from("produits")
        .update(updateData)
        .eq("id", existant.id);

      if (updateError) {
        throw new Error("Erreur lors de la mise à jour du produit.");
      }
      produitId = existant.id;
      incrementes++;
    } else {
      const { data: nouveau, error: insertError } = await supabase
        .from("produits")
        .insert({
          nom,
          prix_achat: prixAchat,
          prix_vente: prixVente,
          quantite,
          boutique_id: boutiqueId,
          seuil_alerte: 5,
          photo_url: photoUrl,
        })
        .select()
        .single();

      if (insertError || !nouveau) {
        throw new Error("Erreur lors de la création du produit.");
      }
      produitId = nouveau.id;
      crees++;
    }

    await supabase.from("historique_produits").insert({
      produit_id: produitId,
      produit_nom: nom,
      boutique_id: boutiqueId,
      type: existant ? "reapprovisionnement" : "creation",
      quantite_ajoutee: quantite,
      prix_achat_unitaire: prixAchat,
      montant_total: quantite * prixAchat,
    });
  }

  return { crees, incrementes };
}

export async function creerBoutiqueAdmin(id: string, identifiant: string, nom: string) {
  const { error } = await supabase.from("boutiques").insert({
    id,
    identifiant: identifiant.toLowerCase().trim(),
    nom,
    mot_de_passe_hash: "gere-par-supabase-auth",
    actif: true,
  });

  if (error) {
    throw new Error("Erreur lors de la création de la boutique.");
  }
}

export async function modifierProduitAdmin(
  produitId: string,
  nom: string,
  prixAchat: number,
  prixVente: number,
  quantite: number,
  seuilAlerte: number,
  photoUrl?: string | null
) {
  const { data: ancien, error: readError } = await supabase
    .from("produits")
    .select("quantite, boutique_id")
    .eq("id", produitId)
    .single();

  if (readError || !ancien) {
    throw new Error("Produit introuvable.");
  }

  const updateData: any = {
    nom,
    prix_achat: prixAchat,
    prix_vente: prixVente,
    quantite,
    seuil_alerte: seuilAlerte,
    updated_at: new Date().toISOString(),
  };
  if (photoUrl !== undefined) updateData.photo_url = photoUrl;

  const { error } = await supabase
    .from("produits")
    .update(updateData)
    .eq("id", produitId);

  if (error) {
    throw new Error("Erreur lors de la modification du produit.");
  }

  const difference = quantite - ancien.quantite;

  // N'enregistre dans l'historique que s'il y a un ajout de stock
  if (difference > 0) {
    await supabase.from("historique_produits").insert({
      produit_id: produitId,
      produit_nom: nom,
      boutique_id: ancien.boutique_id,
      type: "modification",
      quantite_ajoutee: difference,
      prix_achat_unitaire: prixAchat,
      montant_total: difference * prixAchat,
    });
  }
}

export async function supprimerProduitAdmin(produitId: string) {
  const { error } = await supabase.from("produits").delete().eq("id", produitId);

  if (error) {
    throw new Error("Erreur lors de la suppression du produit.");
  }
}

export async function modifierBoutiqueAdmin(
  boutiqueId: string,
  nom: string,
  actif: boolean
) {
  const { error } = await supabase
    .from("boutiques")
    .update({
      nom,
      actif,
      closed_at: actif ? null : new Date().toISOString(),
    })
    .eq("id", boutiqueId);

  if (error) {
    throw new Error("Erreur lors de la modification de la boutique.");
  }
}

const FUNCTIONS_URL = `${process.env.EXPO_PUBLIC_SUPABASE_URL}/functions/v1/gerer-boutique`;

async function appellerFonctionAdmin(body: object) {
  const { data: sessionData } = await supabase.auth.getSession();
  const token = sessionData.session?.access_token;

  if (!token) {
    throw new Error("Session expirée, reconnectez-vous.");
  }

  const res = await fetch(FUNCTIONS_URL, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${token}`,
    },
    body: JSON.stringify(body),
  });

  const result = await res.json();

  if (!res.ok) {
    throw new Error(result.error || "Erreur inconnue");
  }

  return result;
}

export async function creerBoutiqueComplete(
  identifiant: string,
  nom: string,
  motDePasse: string
) {
  return appellerFonctionAdmin({ action: "creer", identifiant, nom, motDePasse });
}

export async function changerMotDePasseBoutique(
  boutiqueId: string,
  nouveauMotDePasse: string
) {
  return appellerFonctionAdmin({
    action: "changer-mot-de-passe",
    boutiqueId,
    nouveauMotDePasse,
  });
}

export async function changerIdentifiantBoutique(
  boutiqueId: string,
  nouvelIdentifiant: string
) {
  return appellerFonctionAdmin({
    action: "changer-identifiant",
    boutiqueId,
    nouvelIdentifiant,
  });
}

export interface MessageFlux {
  id: string;
  contenu: string;
  boutique_id: string | null;
  is_admin: boolean;
  created_at: string;
  demande_id: string | null;
  boutiqueNom: string;
  demande?: {
    id: string;
    produitNom: string;
    quantite: number;
    statut: string;
    boutiqueDemandeuseId: string;
    boutiqueFournisseuseId: string | null;
    boutiqueFournisseuseNom?: string;
  } | null;
}

function nomSansPrefixe(nom: string) {
  return nom.replace(/^Boutique\s+/i, "");
}

export async function getFluxMessages(): Promise<MessageFlux[]> {
  const [
    { data: messages, error: msgError },
    { data: demandes, error: demError },
    { data: boutiques, error: boutError },
    { data: produits, error: prodError },
  ] = await Promise.all([
    supabase.from("messages_demande").select("*").order("created_at", { ascending: true }),
    supabase.from("demandes_produits").select("*"),
    supabase.from("boutiques").select("id, nom"),
    supabase.from("produits").select("id, nom"),
  ]);

  if (msgError) throw new Error("Erreur lors du chargement des messages.");
  if (demError) throw new Error("Erreur lors du chargement des demandes.");
  if (boutError) throw new Error("Erreur lors du chargement des boutiques.");
  if (prodError) throw new Error("Erreur lors du chargement des produits.");

  const boutiquesMap = new Map((boutiques || []).map((b: any) => [b.id, b.nom]));
  const produitsMap = new Map((produits || []).map((p: any) => [p.id, p.nom]));
  const demandesMap = new Map((demandes || []).map((d: any) => [d.id, d]));

  return (messages || []).map((m: any) => {
    const demande = m.demande_id ? demandesMap.get(m.demande_id) : null;
    const nomBoutiqueMessage = m.boutique_id ? boutiquesMap.get(m.boutique_id) : null;

    return {
      id: m.id,
      contenu: m.contenu,
      boutique_id: m.boutique_id,
      is_admin: m.is_admin,
      created_at: m.created_at,
      demande_id: m.demande_id,
      boutiqueNom: m.is_admin ? "Admin" : nomSansPrefixe(nomBoutiqueMessage || "Boutique"),
      demande: demande
        ? {
            id: demande.id,
            produitNom: produitsMap.get(demande.produit_id) ?? "Produit",
            quantite: demande.quantite_demandee,
            statut: demande.statut,
            boutiqueDemandeuseId: demande.boutique_demandeuse_id,
            boutiqueFournisseuseId: demande.boutique_fournisseuse_id,
            boutiqueFournisseuseNom: demande.boutique_fournisseuse_id
              ? nomSansPrefixe(boutiquesMap.get(demande.boutique_fournisseuse_id) || "")
              : undefined,
          }
        : null,
    };
  });
}

export async function envoyerMessageTexte(contenu: string, boutiqueId: string | null, isAdmin: boolean) {
  const { error } = await supabase.from("messages_demande").insert({
    contenu,
    boutique_id: boutiqueId,
    is_admin: isAdmin,
    demande_id: null,
  });
  if (error) throw new Error("Erreur lors de l'envoi du message.");
}

export async function creerDemandeMessage(
  produitId: string,
  produitNom: string,
  quantite: number,
  boutiqueId: string
) {
  const { data: demande, error: demError } = await supabase
    .from("demandes_produits")
    .insert({
      produit_id: produitId,
      boutique_demandeuse_id: boutiqueId,
      quantite_demandee: quantite,
      statut: "ouverte",
    })
    .select()
    .single();

  if (demError || !demande) throw new Error("Erreur lors de la création de la demande.");

  const { error: msgError } = await supabase.from("messages_demande").insert({
    demande_id: demande.id,
    boutique_id: boutiqueId,
    is_admin: false,
    contenu: `Recherche ${quantite} × ${produitNom}`,
  });

  if (msgError) throw new Error("Erreur lors de l'envoi de la demande.");
}

export async function transfererProduit(
  demandeId: string,
  produitNom: string,
  quantiteDemandee: number,
  boutiqueDemandeuseId: string,
  boutiqueFournisseuseId: string
) {
  // Verrou : seule la première boutique qui clique "gagne" le transfert
  const { data: miseAJour, error: majError } = await supabase
    .from("demandes_produits")
    .update({ statut: "resolue", boutique_fournisseuse_id: boutiqueFournisseuseId })
    .eq("id", demandeId)
    .eq("statut", "ouverte")
    .select();

  if (majError) throw new Error("Erreur lors du transfert.");
  if (!miseAJour || miseAJour.length === 0) {
    throw new Error("Ce produit a déjà été transféré par une autre boutique.");
  }

  const { data: produitFournisseur } = await supabase
    .from("produits")
    .select("*")
    .eq("nom", produitNom)
    .eq("boutique_id", boutiqueFournisseuseId)
    .single();

  if (!produitFournisseur) throw new Error("Produit introuvable chez votre boutique.");
  if (produitFournisseur.quantite < quantiteDemandee) {
    throw new Error("Stock insuffisant pour effectuer ce transfert.");
  }

  const { data: produitDemandeur } = await supabase
    .from("produits")
    .select("*")
    .eq("nom", produitNom)
    .eq("boutique_id", boutiqueDemandeuseId)
    .single();

  if (!produitDemandeur) throw new Error("Produit introuvable chez la boutique demandeuse.");

  await supabase
    .from("produits")
    .update({ quantite: produitFournisseur.quantite - quantiteDemandee })
    .eq("id", produitFournisseur.id);

  await supabase
    .from("produits")
    .update({ quantite: produitDemandeur.quantite + quantiteDemandee })
    .eq("id", produitDemandeur.id);

  await supabase.from("mouvements_stock").insert([
    {
      produit_id: produitFournisseur.id,
      boutique_id: boutiqueFournisseuseId,
      type: "transfert_sortant",
      quantite: quantiteDemandee,
      demande_id: demandeId,
    },
    {
      produit_id: produitDemandeur.id,
      boutique_id: boutiqueDemandeuseId,
      type: "transfert_entrant",
      quantite: quantiteDemandee,
      demande_id: demandeId,
    },
  ]);

  await supabase.from("messages_demande").insert({
    demande_id: demandeId,
    boutique_id: boutiqueFournisseuseId,
    is_admin: false,
    contenu: `A transféré ${quantiteDemandee} × ${produitNom}`,
  });
}

export interface HistoriqueEntree {
  id: string;
  produit_nom: string;
  boutique_id: string;
  type: string;
  quantite_ajoutee: number;
  prix_achat_unitaire: number;
  montant_total: number;
  created_at: string;
  boutiqueNom?: string;
}

export async function getHistoriqueProduits(): Promise<HistoriqueEntree[]> {
  const dateReset = await getDerniereReinitialisation();

  let requete = supabase.from("historique_produits").select("*").order("created_at", { ascending: false });
  if (dateReset) {
    requete = requete.gte("created_at", dateReset);
  }

  const [{ data: historique, error }, { data: boutiques }] = await Promise.all([
    requete,
    supabase.from("boutiques").select("id, nom"),
  ]);

  if (error) throw new Error("Erreur lors de la récupération de l'historique.");

  const boutiquesMap = new Map((boutiques || []).map((b: any) => [b.id, b.nom]));

  return (historique || []).map((h: any) => ({
    ...h,
    boutiqueNom: boutiquesMap.get(h.boutique_id) ?? "—",
  }));
}

export async function getInvestissementParBoutique() {
  const historique = await getHistoriqueProduits();

  const totalGeneral = historique.reduce((sum, h) => sum + h.montant_total, 0);

  const parBoutique = new Map<string, { boutiqueId: string; nom: string; total: number }>();
  historique.forEach((h) => {
    const existant = parBoutique.get(h.boutique_id);
    if (existant) {
      existant.total += h.montant_total;
    } else {
      parBoutique.set(h.boutique_id, {
        boutiqueId: h.boutique_id,
        nom: h.boutiqueNom || "—",
        total: h.montant_total,
      });
    }
  });

  return {
    totalGeneral,
    parBoutique: Array.from(parBoutique.values()).sort((a, b) => b.total - a.total),
  };
}

export async function getProduitsStockFaible() {
  const produits = await getAllProduits();
  return produits.filter((p: any) => p.quantite <= p.seuil_alerte);
}

export interface PredictionProduit {
  produitNom: string;
  quantiteTotale: number;
  vitesseJournaliere: number;
  joursRestants: number | null;
  dateEpuisement: Date | null;
  urgence: "critique" | "attention" | "normal" | "stable";
  nombreBoutiques: number;
}

export interface AchatPrevu {
  produitNom: string;
  quantitePredite: number;
  stockActuel: number;
}

export async function getPredictionsStock(): Promise<{
  produits: PredictionProduit[];
  achatsPrevus: AchatPrevu[];
}> {
  const trenteJours = new Date();
  trenteJours.setDate(trenteJours.getDate() - 30);

  const [{ data: produits, error: prodError }, { data: ventes, error: venteError }] = await Promise.all([
    supabase.from("produits").select("nom, quantite, boutique_id"),
    supabase
      .from("ventes")
      .select("produit_nom, quantite_vendue, created_at")
      .gte("created_at", trenteJours.toISOString()),
  ]);

  if (prodError) throw new Error("Erreur lors du chargement des produits.");
  if (venteError) throw new Error("Erreur lors du chargement des ventes.");

  const stockParNom = new Map<string, { quantite: number; boutiques: Set<string> }>();
  (produits || []).forEach((p: any) => {
    const existant = stockParNom.get(p.nom);
    if (existant) {
      existant.quantite += p.quantite;
      existant.boutiques.add(p.boutique_id);
    } else {
      stockParNom.set(p.nom, { quantite: p.quantite, boutiques: new Set([p.boutique_id]) });
    }
  });

  const ventesParNom = new Map<string, number>();
  (ventes || []).forEach((v: any) => {
    if (!v.produit_nom) return;
    ventesParNom.set(v.produit_nom, (ventesParNom.get(v.produit_nom) || 0) + v.quantite_vendue);
  });

  const predictions: PredictionProduit[] = Array.from(stockParNom.entries()).map(([nom, info]) => {
    const totalVendu = ventesParNom.get(nom) || 0;
    const vitesseJournaliere = totalVendu / 30;

    let joursRestants: number | null = null;
    let dateEpuisement: Date | null = null;
    let urgence: PredictionProduit["urgence"] = "stable";

    if (vitesseJournaliere > 0) {
      joursRestants = Math.floor(info.quantite / vitesseJournaliere);
      dateEpuisement = new Date();
      dateEpuisement.setDate(dateEpuisement.getDate() + joursRestants);

      if (joursRestants <= 7) urgence = "critique";
      else if (joursRestants <= 30) urgence = "attention";
      else urgence = "normal";
    }

    return {
      produitNom: nom,
      quantiteTotale: info.quantite,
      vitesseJournaliere,
      joursRestants,
      dateEpuisement,
      urgence,
      nombreBoutiques: info.boutiques.size,
    };
  });

  const avecPrediction = predictions.filter((p) => p.joursRestants !== null);
  avecPrediction.sort((a, b) => (a.joursRestants || 0) - (b.joursRestants || 0));

  // Prédiction d'achat pour le mois prochain : vitesse de vente x 30 jours
  const achatsPrevus: AchatPrevu[] = Array.from(ventesParNom.entries())
    .map(([nom, totalVendu]) => ({
      produitNom: nom,
      quantitePredite: Math.round((totalVendu / 30) * 30),
      stockActuel: stockParNom.get(nom)?.quantite ?? 0,
    }))
    .filter((a) => a.quantitePredite > 0)
    .sort((a, b) => b.quantitePredite - a.quantitePredite)
    .slice(0, 8);

  return { produits: avecPrediction, achatsPrevus };
}

export async function uploaderPhotoProduit(uri: string): Promise<string> {
  const nomFichier = `produit-${Date.now()}-${Math.random().toString(36).slice(2)}.jpg`;

  const reponse = await fetch(uri);
  const arrayBuffer = await reponse.arrayBuffer();

  const { error } = await supabase.storage
    .from("produits-photos")
    .upload(nomFichier, arrayBuffer, { contentType: "image/jpeg" });

  if (error) {
  throw new Error(`Erreur upload: ${error.message}`);
}

  const { data } = supabase.storage.from("produits-photos").getPublicUrl(nomFichier);
  return data.publicUrl;
}

export interface ProduitUnique {
  nom: string;
  photoUrl: string | null;
  prixVenteMin: number;
  prixVenteMax: number;
  quantiteTotale: number;
  nombreBoutiques: number;
}

export async function getProduitsUniques(): Promise<ProduitUnique[]> {
  const produits = await getAllProduits();

  const groupes = new Map<string, ProduitUnique>();

  produits.forEach((p: any) => {
    const existant = groupes.get(p.nom);
    if (existant) {
      existant.quantiteTotale += p.quantite;
      existant.nombreBoutiques += 1;
      existant.prixVenteMin = Math.min(existant.prixVenteMin, p.prix_vente);
      existant.prixVenteMax = Math.max(existant.prixVenteMax, p.prix_vente);
      if (!existant.photoUrl && p.photo_url) existant.photoUrl = p.photo_url;
    } else {
      groupes.set(p.nom, {
        nom: p.nom,
        photoUrl: p.photo_url,
        prixVenteMin: p.prix_vente,
        prixVenteMax: p.prix_vente,
        quantiteTotale: p.quantite,
        nombreBoutiques: 1,
      });
    }
  });

  return Array.from(groupes.values()).sort((a, b) => a.nom.localeCompare(b.nom));
}

export async function getUnProduitParNom(nom: string) {
  const { data, error } = await supabase
    .from("produits")
    .select("*")
    .eq("nom", nom)
    .order("photo_url", { ascending: false, nullsFirst: false })
    .limit(1)
    .single();

  if (error || !data) {
    throw new Error("Produit introuvable.");
  }

  return data;
}

export async function modifierProduitPartout(
  nom: string,
  prixAchat: number,
  prixVente: number,
  photoUrl?: string | null
) {
  const updateData: any = {
    prix_achat: prixAchat,
    prix_vente: prixVente,
    updated_at: new Date().toISOString(),
  };
  if (photoUrl !== undefined) updateData.photo_url = photoUrl;

  const { error } = await supabase
    .from("produits")
    .update(updateData)
    .eq("nom", nom);

  if (error) {
    throw new Error("Erreur lors de la modification du produit.");
  }
}

export async function getDerniereReinitialisation(): Promise<string | null> {
  const { data, error } = await supabase
    .from("reinitialisations_comptables")
    .select("date_reset")
    .order("date_reset", { ascending: false })
    .limit(1)
    .maybeSingle();

  if (error) throw new Error("Erreur lors de la récupération de la dernière réinitialisation.");
  return data?.date_reset ?? null;
}

export async function reinitialiserComptabilite(adminId: string): Promise<{ produitsMarques: number }> {
  const dateCommune = new Date().toISOString();

  const { data: produits, error: prodError } = await supabase
    .from("produits")
    .select("id, nom, quantite, prix_achat, boutique_id");

  if (prodError) throw new Error("Erreur lors de la récupération des produits.");

  const produitsAvecStock = (produits || []).filter((p: any) => p.quantite > 0);

  if (produitsAvecStock.length > 0) {
    const lignes = produitsAvecStock.map((p: any) => ({
      produit_id: p.id,
      produit_nom: p.nom,
      boutique_id: p.boutique_id,
      type: "reste",
      quantite_ajoutee: p.quantite,
      prix_achat_unitaire: p.prix_achat,
      montant_total: p.quantite * p.prix_achat,
      created_at: dateCommune,
    }));

    const { error: insertError } = await supabase.from("historique_produits").insert(lignes);
    if (insertError) throw new Error("Erreur lors de l'enregistrement des restes.");
  }

  const { error: resetError } = await supabase.from("reinitialisations_comptables").insert({
    admin_id: adminId,
    date_reset: dateCommune,
  });

  if (resetError) throw new Error("Erreur lors de l'enregistrement de la réinitialisation.");

  return { produitsMarques: produitsAvecStock.length };
}

export async function getResumeRestes() {
  const dateReset = await getDerniereReinitialisation();
  if (!dateReset) return { montantTotal: 0, parBoutique: [] };

  const { data: restes, error } = await supabase
    .from("historique_produits")
    .select("*")
    .eq("type", "reste")
    .gte("created_at", dateReset);

  if (error) throw new Error("Erreur lors de la récupération des restes.");

  const { data: boutiques } = await supabase.from("boutiques").select("id, nom");
  const boutiquesMap = new Map((boutiques || []).map((b: any) => [b.id, b.nom]));

  const montantTotal = (restes || []).reduce((sum: number, r: any) => sum + r.montant_total, 0);

  const parBoutiqueMap = new Map<string, { boutiqueId: string; nom: string; nombreProduits: number; montant: number }>();
  (restes || []).forEach((r: any) => {
    const existant = parBoutiqueMap.get(r.boutique_id);
    if (existant) {
      existant.nombreProduits += 1;
      existant.montant += r.montant_total;
    } else {
      parBoutiqueMap.set(r.boutique_id, {
        boutiqueId: r.boutique_id,
        nom: boutiquesMap.get(r.boutique_id) ?? "—",
        nombreProduits: 1,
        montant: r.montant_total,
      });
    }
  });

  return {
    montantTotal,
    parBoutique: Array.from(parBoutiqueMap.values()).sort((a, b) => b.montant - a.montant),
  };
}

export async function creerNouveauClient(
  nomOrganisation: string,
  emailAdmin: string,
  motDePasseAdmin: string,
  nomAdmin: string
) {
  const { data: sessionData } = await supabase.auth.getSession();
  const token = sessionData.session?.access_token;

  if (!token) {
    throw new Error("Session expirée, reconnectez-vous.");
  }

  const url = `${process.env.EXPO_PUBLIC_SUPABASE_URL}/functions/v1/creer-client`;

  const res = await fetch(url, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${token}`,
    },
    body: JSON.stringify({ nomOrganisation, emailAdmin, motDePasseAdmin, nomAdmin }),
  });

  const result = await res.json();

  if (!res.ok) {
    throw new Error(result.error || "Erreur inconnue");
  }

  return result;
}

export async function getMonProfilAdmin(adminId: string) {
  const { data, error } = await supabase
    .from("admins")
    .select("*")
    .eq("id", adminId)
    .single();

  if (error || !data) {
    throw new Error("Profil introuvable.");
  }

  return data;
}

export async function getToutesLesOrganisations() {
  const { data, error } = await supabase
    .from("organisations")
    .select("*, admins(nom, email)")
    .order("created_at", { ascending: false });

  if (error) {
    throw new Error("Erreur lors de la récupération des organisations.");
  }

  return data;
}