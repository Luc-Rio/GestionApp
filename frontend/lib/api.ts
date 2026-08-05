const API_URL = process.env.NEXT_PUBLIC_API_URL;

export interface Produit {
  id: string;
  nom: string;
  photoUrl: string | null;
  prixAchat: number;
  prixVente: number;
  quantite: number;
  seuilAlerte: number;
  boutiqueId: string;
}

export async function getProduitsByBoutique(boutiqueId: string): Promise<Produit[]> {
  const res = await fetch(`${API_URL}/api/Produits/boutique/${boutiqueId}`, {
    cache: "no-store",
  });

  if (!res.ok) {
    throw new Error("Erreur lors de la récupération des produits");
  }

  return res.json();
}