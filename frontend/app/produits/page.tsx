import { getProduitsByBoutique } from "@/lib/api";

// Temporaire : id de "Boutique Analakely", en dur pour l'instant.
// Ça viendra de la connexion (Phase 8) une fois l'authentification en place.
const BOUTIQUE_ID = "80d253a5-73e0-44b0-b1a6-b5498f6cf480";

export default async function ProduitsPage() {
  const produits = await getProduitsByBoutique(BOUTIQUE_ID);

  return (
    <main className="min-h-screen bg-black text-white p-6">
      <h1 className="text-2xl font-semibold mb-6">Mes produits</h1>

      {produits.length === 0 ? (
        <p className="text-gray-400">Aucun produit pour cette boutique.</p>
      ) : (
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
          {produits.map((produit) => (
            <div
              key={produit.id}
              className="bg-neutral-900 border border-neutral-800 rounded-xl p-4"
            >
              <p className="font-medium">{produit.nom}</p>
              <p className="text-sm text-gray-400 mt-1">
                {produit.quantite} restants
              </p>
              <div className="flex justify-between items-center mt-3">
                <span className="font-semibold">
                  {produit.prixVente.toLocaleString("fr-FR")} Ar
                </span>
                <button className="bg-[#8DC63F] text-black text-sm font-medium px-3 py-1 rounded-md">
                  Vendre
                </button>
              </div>
            </div>
          ))}
        </div>
      )}
    </main>
  );
}