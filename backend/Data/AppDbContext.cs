using Microsoft.EntityFrameworkCore;
using GestionApp.Api.Models;

namespace GestionApp.Api.Data;

public class AppDbContext : DbContext
{
    public AppDbContext(DbContextOptions<AppDbContext> options) : base(options)
    {
    }

    public DbSet<Boutique> Boutiques { get; set; }
    public DbSet<Produit> Produits { get; set; }
    public DbSet<Vente> Ventes { get; set; }
    public DbSet<Admin> Admins { get; set; }

    protected override void OnModelCreating(ModelBuilder modelBuilder)
    {
        // Fait correspondre les noms de tables C# (PascalCase) aux noms réels dans Supabase (snake_case)
        modelBuilder.Entity<Boutique>().ToTable("boutiques");
        modelBuilder.Entity<Produit>().ToTable("produits");
        modelBuilder.Entity<Vente>().ToTable("ventes");
        modelBuilder.Entity<Admin>().ToTable("admins");

        modelBuilder.Entity<Boutique>(entity =>
        {
            entity.Property(e => e.Id).HasColumnName("id");
            entity.Property(e => e.Nom).HasColumnName("nom");
            entity.Property(e => e.MotDePasseHash).HasColumnName("mot_de_passe_hash");
            entity.Property(e => e.Actif).HasColumnName("actif");
            entity.Property(e => e.CreatedAt).HasColumnName("created_at");
            entity.Property(e => e.ClosedAt).HasColumnName("closed_at");
        });

        modelBuilder.Entity<Produit>(entity =>
        {
            entity.Property(e => e.Id).HasColumnName("id");
            entity.Property(e => e.Nom).HasColumnName("nom");
            entity.Property(e => e.PhotoUrl).HasColumnName("photo_url");
            entity.Property(e => e.PrixAchat).HasColumnName("prix_achat");
            entity.Property(e => e.PrixVente).HasColumnName("prix_vente");
            entity.Property(e => e.Quantite).HasColumnName("quantite");
            entity.Property(e => e.SeuilAlerte).HasColumnName("seuil_alerte");
            entity.Property(e => e.BoutiqueId).HasColumnName("boutique_id");
            entity.Property(e => e.CreatedAt).HasColumnName("created_at");
            entity.Property(e => e.UpdatedAt).HasColumnName("updated_at");

            entity.HasOne(p => p.Boutique)
                  .WithMany(b => b.Produits)
                  .HasForeignKey(p => p.BoutiqueId);
        });

        modelBuilder.Entity<Vente>(entity =>
        {
            entity.Property(e => e.Id).HasColumnName("id");
            entity.Property(e => e.ProduitId).HasColumnName("produit_id");
            entity.Property(e => e.BoutiqueId).HasColumnName("boutique_id");
            entity.Property(e => e.QuantiteVendue).HasColumnName("quantite_vendue");
            entity.Property(e => e.PrixApplique).HasColumnName("prix_applique");
            entity.Property(e => e.CreatedAt).HasColumnName("created_at");
        });

        modelBuilder.Entity<Admin>(entity =>
        {
            entity.Property(e => e.Id).HasColumnName("id");
            entity.Property(e => e.Nom).HasColumnName("nom");
            entity.Property(e => e.Email).HasColumnName("email");
            entity.Property(e => e.CreatedAt).HasColumnName("created_at");
        });
    }
}