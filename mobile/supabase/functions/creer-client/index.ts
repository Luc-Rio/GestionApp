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
    const { nomOrganisation, emailAdmin, motDePasseAdmin, nomAdmin } = body;

    if (!nomOrganisation || !emailAdmin || !motDePasseAdmin || !nomAdmin) {
      return new Response(JSON.stringify({ error: "Champs manquants" }), {
        status: 400,
        headers: { "Content-Type": "application/json" },
      });
    }

    // Vérifie que l'appelant est bien un super admin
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

    const { data: appelant } = await supabaseAdmin
      .from("admins")
      .select("est_super_admin")
      .eq("id", userData.user.id)
      .single();

    if (!appelant?.est_super_admin) {
      return new Response(JSON.stringify({ error: "Réservé au super administrateur" }), {
        status: 403,
        headers: { "Content-Type": "application/json" },
      });
    }

    // Crée l'organisation
    const { data: organisation, error: orgError } = await supabaseAdmin
      .from("organisations")
      .insert({ nom: nomOrganisation })
      .select()
      .single();

    if (orgError || !organisation) {
      return new Response(JSON.stringify({ error: "Erreur lors de la création de l'organisation" }), {
        status: 400,
        headers: { "Content-Type": "application/json" },
      });
    }

    // Crée le compte Auth pour le nouvel admin
    const { data: newUser, error: createError } = await supabaseAdmin.auth.admin.createUser({
      email: emailAdmin,
      password: motDePasseAdmin,
      email_confirm: true,
    });

    if (createError || !newUser.user) {
      // Nettoie l'organisation créée si l'admin échoue
      await supabaseAdmin.from("organisations").delete().eq("id", organisation.id);
      return new Response(JSON.stringify({ error: createError?.message || "Erreur création compte admin" }), {
        status: 400,
        headers: { "Content-Type": "application/json" },
      });
    }

    // Crée la fiche admin, rattachée à la nouvelle organisation
    const { error: adminError } = await supabaseAdmin.from("admins").insert({
      id: newUser.user.id,
      nom: nomAdmin,
      email: emailAdmin,
      organisation_id: organisation.id,
      est_super_admin: false,
    });

    if (adminError) {
      await supabaseAdmin.auth.admin.deleteUser(newUser.user.id);
      await supabaseAdmin.from("organisations").delete().eq("id", organisation.id);
      return new Response(JSON.stringify({ error: adminError.message }), {
        status: 400,
        headers: { "Content-Type": "application/json" },
      });
    }

    return new Response(
      JSON.stringify({ success: true, organisationId: organisation.id, adminId: newUser.user.id }),
      { status: 200, headers: { "Content-Type": "application/json" } }
    );
  } catch (e) {
    return new Response(JSON.stringify({ error: String(e) }), {
      status: 500,
      headers: { "Content-Type": "application/json" },
    });
  }
});