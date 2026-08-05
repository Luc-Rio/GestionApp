namespace GestionApp.Api.Models;

public class Boutique
{
    public Guid Id { get; set; }
    public string Nom { get; set; } = string.Empty;
    public string MotDePasseHash { get; set; } = string.Empty;
    public bool Actif { get; set; } = true;
    public DateTime CreatedAt { get; set; }
    public DateTime? ClosedAt { get; set; }

    public List<Produit> Produits { get; set; } = new();
}