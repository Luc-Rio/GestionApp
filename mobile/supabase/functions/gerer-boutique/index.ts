import { createClient } from "npm:@supabase/supabase-js@2";

const supabaseAdmin = createClient(
  Deno.env.get("SUPABASE_URL")!,
  Deno.env.get("SERVICE_ROLE_KEY")!
);

Deno.serve(async (req) => {
  if (req.method !== "POST") {
    return new Response(JSON.stringify({ error: "Méthode non autorisée" }), {
      status: 405,
      headers: { "Content-Type": "application/json" },
    });
  }

  try {
    const body = await req.json();
    const { action } = body;

    // Vérifie que l'appelant est bien un admin authentifié
    const authHeader = req.headers.get("Authorization");
    if (!authHeader) {
      return new Response(JSON.stringify({ error: "Non authentifié" }), {
        status: 401,
        headers: { "Content-Type": "application/json" },
      });
    }

    const token = authHeader.replace("Bearer ", "");
    const { data: userData, error: userError } = await supabaseAdmin.auth.getUser(token);

    if (userError || !userData.user) {
      return new Response(JSON.stringify({ error: "Token invalide" }), {
        status: 401,
        headers: { "Content-Type": "application/json" },
      });
    }

    const { data: adminCheck } = await supabaseAdmin
      .from("admins")
      .select("id, organisation_id")
      .eq("id", userData.user.id)
      .single();

    if (!adminCheck) {
      return new Response(JSON.stringify({ error: "Droits administrateur requis" }), {
        status: 403,
        headers: { "Content-Type": "application/json" },
      });
    }

    // ============================
    // ACTION : créer une boutique
    // ============================
    if (action === "creer") {
      const { identifiant, nom, motDePasse } = body;

      if (!identifiant || !nom || !motDePasse) {
        return new Response(JSON.stringify({ error: "Champs manquants" }), {
          status: 400,
          headers: { "Content-Type": "application/json" },
        });
      }

      // Récupère l'organisation de l'admin qui fait la demande
      const { data: adminData } = await supabaseAdmin
        .from("admins")
        .select("organisation_id")
        .eq("id", userData.user.id)
        .single();

      if (!adminData?.organisation_id) {
        return new Response(JSON.stringify({ error: "Organisation introuvable pour cet admin" }), {
          status: 400,
          headers: { "Content-Type": "application/json" },
        });
      }

      const email = `boutique-${identifiant.toLowerCase().trim()}@gestionapp.local`;

      const { data: newUser, error: createError } = await supabaseAdmin.auth.admin.createUser({
        email,
        password: motDePasse,
        email_confirm: true,
      });

      if (createError || !newUser.user) {
        return new Response(JSON.stringify({ error: createError?.message || "Erreur création compte" }), {
          status: 400,
          headers: { "Content-Type": "application/json" },
        });
      }

      const { error: insertError } = await supabaseAdmin.from("boutiques").insert({
        id: newUser.user.id,
        identifiant: identifiant.toLowerCase().trim(),
        nom,
        mot_de_passe_hash: "gere-par-supabase-auth",
        actif: true,
        organisation_id: adminData.organisation_id,
      });

      if (insertError) {
        // Si l'insertion échoue, on supprime le compte Auth créé pour ne pas laisser d'orphelin
        await supabaseAdmin.auth.admin.deleteUser(newUser.user.id);
        return new Response(JSON.stringify({ error: insertError.message }), {
          status: 400,
          headers: { "Content-Type": "application/json" },
        });
      }

      return new Response(JSON.stringify({ success: true, id: newUser.user.id }), {
        status: 200,
        headers: { "Content-Type": "application/json" },
      });
    }

    // ============================
    // ACTION : changer le mot de passe
    // ============================
    if (action === "changer-mot-de-passe") {
      const { boutiqueId, nouveauMotDePasse } = body;

      if (!boutiqueId || !nouveauMotDePasse) {
        return new Response(JSON.stringify({ error: "Champs manquants" }), {
          status: 400,
          headers: { "Content-Type": "application/json" },
        });
      }

      const { error } = await supabaseAdmin.auth.admin.updateUserById(boutiqueId, {
        password: nouveauMotDePasse,
      });

      if (error) {
        return new Response(JSON.stringify({ error: error.message }), {
          status: 400,
          headers: { "Content-Type": "application/json" },
        });
      }

      return new Response(JSON.stringify({ success: true }), {
        status: 200,
        headers: { "Content-Type": "application/json" },
      });
    }

    // ============================
    // ACTION : changer l'identifiant de connexion
    // ============================
    if (action === "changer-identifiant") {
      const { boutiqueId, nouvelIdentifiant } = body;

      if (!boutiqueId || !nouvelIdentifiant) {
        return new Response(JSON.stringify({ error: "Champs manquants" }), {
          status: 400,
          headers: { "Content-Type": "application/json" },
        });
      }

      const nouvelEmail = `boutique-${nouvelIdentifiant.toLowerCase().trim()}@gestionapp.local`;

      const { error: authError } = await supabaseAdmin.auth.admin.updateUserById(boutiqueId, {
        email: nouvelEmail,
        email_confirm: true,
      });

      if (authError) {
        return new Response(JSON.stringify({ error: authError.message }), {
          status: 400,
          headers: { "Content-Type": "application/json" },
        });
      }

      const { error: dbError } = await supabaseAdmin
        .from("boutiques")
        .update({ identifiant: nouvelIdentifiant.toLowerCase().trim() })
        .eq("id", boutiqueId);

      if (dbError) {
        return new Response(JSON.stringify({ error: dbError.message }), {
          status: 400,
          headers: { "Content-Type": "application/json" },
        });
      }

      return new Response(JSON.stringify({ success: true }), {
        status: 200,
        headers: { "Content-Type": "application/json" },
      });
    }

    return new Response(JSON.stringify({ error: "Action inconnue" }), {
      status: 400,
      headers: { "Content-Type": "application/json" },
    });
  } catch (e) {
    return new Response(JSON.stringify({ error: String(e) }), {
      status: 500,
      headers: { "Content-Type": "application/json" },
    });
  }
});